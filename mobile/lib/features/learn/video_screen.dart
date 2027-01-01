import 'dart:async';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../services/offline_video_store.dart';

class _HlsQuality {
  final String label;
  final int height;
  final String url;
  const _HlsQuality({required this.label, required this.height, required this.url});
}

String _fmt(Duration d) {
  final total = d.inSeconds < 0 ? 0 : d.inSeconds;
  final h = total ~/ 3600;
  final m = (total % 3600) ~/ 60;
  final s = total % 60;
  if (h > 0) {
    return '$h:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }
  return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
}

class VideoScreen extends StatefulWidget {
  final ApiClient api;
  final String lectureId, title;
  const VideoScreen({super.key, required this.api, required this.lectureId, required this.title});
  @override
  State<VideoScreen> createState() => _VideoScreenState();
}

class _VideoScreenState extends State<VideoScreen> with WidgetsBindingObserver {
  static const List<double> _speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

  VideoPlayerController? vc;
  String? err;
  String? streamUrl;
  String? embedUrl;
  String watermark = '';
  double speed = 1.0;
  bool useLearnEndpoint = true;

  bool isHls = false;
  bool isOffline = false;
  bool savedInApp = false;
  bool downloading = false;
  double downloadProgress = 0;
  CancelToken? _cancelDownload;

  List<_HlsQuality> qualities = [];
  String selectedQualityLabel = 'Auto';

  Timer? _saveTimer;
  Timer? _uiTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _init();
  }

  Future<void> _init() async {
    // 1. Check if lecture is already saved inside private app sandbox first (works completely offline!)
    final localFile = await OfflineVideoStore.getLocalFile(widget.lectureId);
    if (localFile != null) {
      if (mounted) {
        setState(() {
          savedInApp = true;
          isOffline = true;
        });
      }
      await _openFile(localFile, resumeSec: 0);
      return;
    }

    // 2. Otherwise fetch signed playback URL from backend
    try {
      String? url;
      String? pbType;
      int resumeSec = 0;
      try {
        final r = await widget.api.dio.get('/learn/lectures/${widget.lectureId}/playback');
        url = r.data['playbackUrl']?.toString();
        pbType = r.data['playbackType']?.toString();
        resumeSec = int.tryParse(r.data['resumePositionSec']?.toString() ?? '0') ?? 0;
        watermark = r.data['watermark']?.toString() ?? '';
        useLearnEndpoint = true;
      } catch (_) {
        final r = await widget.api.dio.get('/lectures/${widget.lectureId}/playback');
        url = r.data['url']?.toString();
        resumeSec = int.tryParse(r.data['resumeAtSec']?.toString() ?? '0') ?? 0;
        watermark = r.data['watermark']?.toString() ?? '';
        useLearnEndpoint = false;
      }

      if (url == null || url.isEmpty) {
        if (mounted) setState(() => err = 'Video is processing or no media URL is attached yet.');
        return;
      }

      final lower = url.toLowerCase();
      if (pbType == 'youtube' || pbType == 'vimeo' || lower.contains('youtube.com') || lower.contains('youtu.be') || lower.contains('vimeo.com')) {
        if (mounted) setState(() => embedUrl = url);
        return;
      }

      streamUrl = url;
      isHls = pbType == 'hls' || RegExp(r'\.m3u8(\?|$)', caseSensitive: false).hasMatch(url);
      if (isHls) {
        unawaited(_loadHlsVariants(url));
      }

      await _openNetwork(url, resumeSec: resumeSec);
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    }
  }

  Future<void> _loadHlsVariants(String masterUrl) async {
    try {
      final resp = await Dio().get<String>(masterUrl, options: Options(responseType: ResponseType.plain));
      final body = resp.data ?? '';
      if (!body.contains('#EXT-X-STREAM-INF')) return;

      final masterUri = Uri.parse(masterUrl);
      final lines = body.split(RegExp(r'\r?\n'));
      final parsed = <_HlsQuality>[];
      final seenHeights = <int>{};

      for (var i = 0; i < lines.length; i++) {
        final line = lines[i].trim();
        if (!line.startsWith('#EXT-X-STREAM-INF')) continue;
        final resMatch = RegExp(r'RESOLUTION=(\d+)x(\d+)').firstMatch(line);
        final height = resMatch != null ? int.tryParse(resMatch.group(2) ?? '0') ?? 0 : 0;
        if (i + 1 < lines.length) {
          final next = lines[i + 1].trim();
          if (next.isEmpty || next.startsWith('#')) continue;
          final resolved = masterUri.resolve(next).toString();
          if (height > 0 && seenHeights.add(height)) {
            parsed.add(_HlsQuality(label: '${height}p', height: height, url: resolved));
          }
        }
      }
      parsed.sort((a, b) => a.height.compareTo(b.height));
      if (mounted && parsed.isNotEmpty) {
        setState(() => qualities = parsed);
      }
    } catch (_) {
      // Leave Auto mode if playlist cannot be parsed
    }
  }

  Future<void> _openNetwork(String url, {int resumeSec = 0}) async {
    final old = vc;
    final next = VideoPlayerController.networkUrl(Uri.parse(url));
    await next.initialize();
    if (resumeSec > 2 && resumeSec < next.value.duration.inSeconds) {
      await next.seekTo(Duration(seconds: resumeSec));
    }
    await next.setPlaybackSpeed(speed);
    await next.play();
    await old?.dispose();
    if (!mounted) {
      await next.dispose();
      return;
    }
    vc = next;
    _startTimers();
    setState(() {
      isOffline = false;
      err = null;
    });
  }

  Future<void> _openFile(File file, {int resumeSec = 0}) async {
    final old = vc;
    final next = VideoPlayerController.file(file);
    await next.initialize();
    if (resumeSec > 2 && resumeSec < next.value.duration.inSeconds) {
      await next.seekTo(Duration(seconds: resumeSec));
    }
    await next.setPlaybackSpeed(speed);
    await next.play();
    await old?.dispose();
    if (!mounted) {
      await next.dispose();
      return;
    }
    vc = next;
    _startTimers();
    setState(() {
      isOffline = true;
      savedInApp = true;
      err = null;
    });
  }

  void _startTimers() {
    _saveTimer?.cancel();
    _uiTimer?.cancel();
    _saveTimer = Timer.periodic(const Duration(seconds: 15), (_) => _save());
    _uiTimer = Timer.periodic(const Duration(milliseconds: 500), (_) {
      if (mounted && vc != null && vc!.value.isInitialized) setState(() {});
    });
  }

  Future<void> _switchQuality(String label, String url) async {
    final curSec = vc?.value.position.inSeconds ?? 0;
    setState(() => selectedQualityLabel = label);
    try {
      await _openNetwork(url, resumeSec: curSec);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not switch quality: ${formatApiError(e)}')));
      }
    }
  }

  Future<void> _downloadInApp() async {
    final url = streamUrl;
    if (url == null || isHls || downloading) return;
    _cancelDownload = CancelToken();
    setState(() {
      downloading = true;
      downloadProgress = 0;
    });
    try {
      final entry = await OfflineVideoStore.download(
        lectureId: widget.lectureId,
        title: widget.title,
        url: url,
        cancelToken: _cancelDownload,
        onProgress: (rec, total) {
          if (mounted && total > 0) {
            setState(() => downloadProgress = rec / total);
          }
        },
      );
      if (!mounted) return;
      final mb = (entry.sizeBytes / (1024 * 1024)).toStringAsFixed(1);
      setState(() {
        savedInApp = true;
        downloading = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Saved offline inside app ($mb MB) — hidden from Gallery/Downloads.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => downloading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Offline download failed: ${formatApiError(e)}')),
      );
    }
  }

  Future<void> _removeOffline() async {
    await OfflineVideoStore.remove(widget.lectureId);
    if (!mounted) return;
    setState(() {
      savedInApp = false;
      isOffline = false;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Removed offline video from app storage.')),
    );
  }

  void _openSettingsSheet() {
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Video Settings', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
              const SizedBox(height: 12),
              const Text('Playback Speed', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.black54)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final s in _speeds)
                    ChoiceChip(
                      label: Text('${s}x'),
                      selected: speed == s,
                      onSelected: (_) async {
                        setState(() => speed = s);
                        await vc?.setPlaybackSpeed(s);
                        if (ctx.mounted) Navigator.pop(ctx);
                      },
                    ),
                ],
              ),
              const SizedBox(height: 14),
              const Text('Video Quality', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.black54)),
              const SizedBox(height: 6),
              if (isHls && qualities.isNotEmpty && streamUrl != null)
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    ChoiceChip(
                      label: const Text('Auto'),
                      selected: selectedQualityLabel == 'Auto',
                      onSelected: (_) {
                        Navigator.pop(ctx);
                        _switchQuality('Auto', streamUrl!);
                      },
                    ),
                    for (final q in qualities)
                      ChoiceChip(
                        label: Text(q.label),
                        selected: selectedQualityLabel == q.label,
                        onSelected: (_) {
                          Navigator.pop(ctx);
                          _switchQuality(q.label, q.url);
                        },
                      ),
                  ],
                )
              else
                Text(
                  isOffline
                      ? 'Playing saved offline video inside app.'
                      : 'Single quality MP4 stream. Multi-resolution (180p / 240p / 360p / 720p / 1080p) ke liye HLS (.m3u8) URL upload karein.',
                  style: const TextStyle(fontSize: 12, color: Colors.black54),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _seekBy(int deltaSeconds) async {
    final v = vc;
    if (v == null || !v.value.isInitialized) return;
    final target = v.value.position + Duration(seconds: deltaSeconds);
    final clamped = target < Duration.zero
        ? Duration.zero
        : (target > v.value.duration ? v.value.duration : target);
    await v.seekTo(clamped);
  }

  Future<void> _save() async {
    final v = vc;
    if (v == null || !v.value.isInitialized || isOffline) return;
    final pos = v.value.position.inSeconds;
    final dur = v.value.duration.inSeconds;
    final done = v.value.position >= v.value.duration - const Duration(seconds: 5);
    try {
      if (useLearnEndpoint) {
        await widget.api.dio.put('/learn/lectures/${widget.lectureId}/progress', data: {'positionSec': pos, 'durationSec': dur});
      } else {
        await widget.api.dio.put('/lectures/${widget.lectureId}/progress', data: {'positionSec': pos, 'completed': done});
      }
    } catch (_) {}
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s != AppLifecycleState.resumed) {
      vc?.pause();
      _save();
    }
  }

  @override
  void dispose() {
    _cancelDownload?.cancel();
    _save();
    _saveTimer?.cancel();
    _uiTimer?.cancel();
    vc?.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        appBar: AppBar(
          title: Text(widget.title, maxLines: 1, overflow: TextOverflow.ellipsis),
          actions: [
            if (embedUrl == null && vc != null) ...[
              TextButton(
                onPressed: _openSettingsSheet,
                child: Text('${speed}x · $selectedQualityLabel', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
              ),
              IconButton(
                tooltip: 'Speed & Quality Settings',
                icon: const Icon(Icons.settings),
                onPressed: _openSettingsSheet,
              ),
            ],
          ],
        ),
        body: embedUrl != null
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.ondemand_video_rounded, color: Colors.redAccent, size: 48),
                          const SizedBox(height: 10),
                          Text(widget.title, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                          const SizedBox(height: 6),
                          const Text(
                            'YouTube / Vimeo lecture linked. Quality (144p–1080p) & speed (0.25x–2x) controls open inside the YouTube/Vimeo player.',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 12.5, color: Colors.black54),
                          ),
                          const SizedBox(height: 14),
                          FilledButton.icon(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: embedUrl!));
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Video link copied.')),
                              );
                            },
                            icon: const Icon(Icons.copy, size: 18),
                            label: const Text('Copy Video Link'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              )
            : err != null
                ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(err!, textAlign: TextAlign.center)))
                : vc == null || !vc!.value.isInitialized
                    ? const Center(child: CircularProgressIndicator())
                    : Column(
                        children: [
                          AspectRatio(
                            aspectRatio: vc!.value.aspectRatio > 0 ? vc!.value.aspectRatio : 16 / 9,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                VideoPlayer(vc!),
                                if (watermark.isNotEmpty)
                                  Positioned(
                                    right: 8,
                                    top: 8,
                                    child: Opacity(
                                      opacity: 0.45,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        color: Colors.black54,
                                        child: Text(watermark, style: const TextStyle(color: Colors.white, fontSize: 10)),
                                      ),
                                    ),
                                  ),
                                if (isOffline)
                                  Positioned(
                                    left: 8,
                                    top: 8,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(color: const Color(0xFF059669), borderRadius: BorderRadius.circular(6)),
                                      child: const Text('OFFLINE · IN-APP', style: TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800)),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          VideoProgressIndicator(vc!, allowScrubbing: true),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('${_fmt(vc!.value.position)} / ${_fmt(vc!.value.duration)}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600)),
                                Text('Speed: ${speed}x · $selectedQualityLabel', style: const TextStyle(fontSize: 11.5, color: primaryIndigo, fontWeight: FontWeight.w700)),
                              ],
                            ),
                          ),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              IconButton(iconSize: 32, onPressed: () => _seekBy(-10), icon: const Icon(Icons.replay_10)),
                              IconButton(
                                iconSize: 52,
                                color: primaryIndigo,
                                icon: Icon(vc!.value.isPlaying ? Icons.pause_circle_filled : Icons.play_circle_filled),
                                onPressed: () => setState(() => vc!.value.isPlaying ? vc!.pause() : vc!.play()),
                              ),
                              IconButton(iconSize: 32, onPressed: () => _seekBy(10), icon: const Icon(Icons.forward_10)),
                            ],
                          ),
                          const Divider(height: 24),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                if (downloading) ...[
                                  LinearProgressIndicator(value: downloadProgress > 0 ? downloadProgress : null),
                                  const SizedBox(height: 6),
                                  Text(
                                    'Downloading inside app storage… ${(downloadProgress * 100).round()}%',
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                  ),
                                ] else if (savedInApp)
                                  Row(
                                    children: [
                                      const Expanded(
                                        child: Text(
                                          'Saved offline inside app (not in Gallery / Downloads).',
                                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF047857)),
                                        ),
                                      ),
                                      TextButton.icon(
                                        onPressed: _removeOffline,
                                        icon: const Icon(Icons.delete_outline, color: Colors.red),
                                        label: const Text('Remove', style: TextStyle(color: Colors.red)),
                                      ),
                                    ],
                                  )
                                else if (!isHls && streamUrl != null)
                                  FilledButton.icon(
                                    style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669)),
                                    onPressed: _downloadInApp,
                                    icon: const Icon(Icons.download_for_offline_outlined),
                                    label: const Text('Save Offline in App (Private Storage)'),
                                  )
                                else if (isHls)
                                  const Text(
                                    'Adaptive HLS stream (.m3u8) — use the Settings icon for 180p/240p/360p/720p/1080p quality switching.',
                                    textAlign: TextAlign.center,
                                    style: TextStyle(fontSize: 11.5, color: Colors.black54),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
      );
}
