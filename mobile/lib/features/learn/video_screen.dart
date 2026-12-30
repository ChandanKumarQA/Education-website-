import 'dart:async';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../../core/api_client.dart';

class VideoScreen extends StatefulWidget {
  final ApiClient api;
  final String lectureId, title;
  const VideoScreen({super.key, required this.api, required this.lectureId, required this.title});
  @override
  State<VideoScreen> createState() => _VideoScreenState();
}

class _VideoScreenState extends State<VideoScreen> with WidgetsBindingObserver {
  VideoPlayerController? vc;
  String? err;
  String watermark = '';
  double speed = 1.0;
  bool useLearnEndpoint = true;
  Timer? t;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _init();
  }

  Future<void> _init() async {
    try {
      String? url;
      int resumeSec = 0;
      try {
        final r = await widget.api.dio.get('/learn/lectures/${widget.lectureId}/playback');
        url = r.data['playbackUrl']?.toString();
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
        setState(() => err = 'Video is processing or no media URL is attached yet.');
        return;
      }

      vc = VideoPlayerController.networkUrl(Uri.parse(url));
      await vc!.initialize();
      if (resumeSec > 2) await vc!.seekTo(Duration(seconds: resumeSec));
      await vc!.setPlaybackSpeed(speed);
      await vc!.play();
      t = Timer.periodic(const Duration(seconds: 15), (_) => _save());
      if (mounted) setState(() {});
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    }
  }

  Future<void> _save() async {
    final v = vc;
    if (v == null || !v.value.isInitialized) return;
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
    _save();
    t?.cancel();
    vc?.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        appBar: AppBar(
          title: Text(widget.title),
          actions: [
            PopupMenuButton<double>(
              tooltip: 'Playback Speed',
              initialValue: speed,
              onSelected: (v) async {
                setState(() => speed = v);
                await vc?.setPlaybackSpeed(v);
              },
              itemBuilder: (_) => [0.75, 1.0, 1.25, 1.5, 2.0]
                  .map((s) => PopupMenuItem(value: s, child: Text('${s}x')))
                  .toList(),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
                child: Text('${speed}x', style: const TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
        body: err != null
            ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(err!, textAlign: TextAlign.center)))
            : vc == null || !vc!.value.isInitialized
                ? const Center(child: CircularProgressIndicator())
                : Column(
                    children: [
                      AspectRatio(
                        aspectRatio: vc!.value.aspectRatio,
                        child: Stack(
                          children: [
                            VideoPlayer(vc!),
                            if (watermark.isNotEmpty)
                              Positioned(
                                right: 8,
                                top: 8,
                                child: Opacity(
                                  opacity: 0.45,
                                  child: Text(watermark, style: const TextStyle(color: Colors.white, fontSize: 11)),
                                ),
                              ),
                          ],
                        ),
                      ),
                      VideoProgressIndicator(vc!, allowScrubbing: true),
                      const SizedBox(height: 8),
                      IconButton(
                        iconSize: 44,
                        icon: Icon(vc!.value.isPlaying ? Icons.pause_circle : Icons.play_circle),
                        onPressed: () => setState(() => vc!.value.isPlaying ? vc!.pause() : vc!.play()),
                      ),
                    ],
                  ),
      );
}
