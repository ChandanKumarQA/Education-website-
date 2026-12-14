import 'dart:async';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../../core/api_client.dart';

class VideoScreen extends StatefulWidget {
  final ApiClient api; final String lectureId, title;
  const VideoScreen({super.key, required this.api, required this.lectureId, required this.title});
  @override State<VideoScreen> createState() => _S();
}
class _S extends State<VideoScreen> with WidgetsBindingObserver {
  VideoPlayerController? vc; String? err; String watermark = ''; Timer? t;
  @override void initState() { super.initState(); WidgetsBinding.instance.addObserver(this); _init(); }
  Future<void> _init() async {
    try {
      final r = await widget.api.dio.get('/lectures/${widget.lectureId}/playback'); // short-lived signed URL
      watermark = r.data['watermark'];
      vc = VideoPlayerController.networkUrl(Uri.parse(r.data['url']));
      await vc!.initialize(); await vc!.seekTo(Duration(seconds: r.data['resumeAtSec'] ?? 0)); await vc!.play();
      t = Timer.periodic(const Duration(seconds: 15), (_) => _save());
      setState(() {});
    } catch (_) { setState(() => err = 'Cannot play this lecture'); }
  }
  Future<void> _save() async {
    final v = vc; if (v == null || !v.value.isInitialized) return;
    final done = v.value.position >= v.value.duration - const Duration(seconds: 5);
    try { await widget.api.dio.put('/lectures/${widget.lectureId}/progress', data: {'positionSec': v.value.position.inSeconds, 'completed': done}); } catch (_) {}
  }
  @override void didChangeAppLifecycleState(AppLifecycleState s) { if (s != AppLifecycleState.resumed) { vc?.pause(); _save(); } }
  @override void dispose() { _save(); t?.cancel(); vc?.dispose(); WidgetsBinding.instance.removeObserver(this); super.dispose(); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: Text(widget.title)), body: err != null ? Center(child: Text(err!)) : vc == null || !vc!.value.isInitialized
    ? const Center(child: CircularProgressIndicator())
    : Column(children: [AspectRatio(aspectRatio: vc!.value.aspectRatio, child: Stack(children: [VideoPlayer(vc!), Positioned(right: 8, top: 8, child: Opacity(opacity: .4, child: Text(watermark, style: const TextStyle(color: Colors.white))))])),
      VideoProgressIndicator(vc!, allowScrubbing: true),
      IconButton(iconSize: 40, icon: Icon(vc!.value.isPlaying ? Icons.pause : Icons.play_arrow), onPressed: () => setState(() => vc!.value.isPlaying ? vc!.pause() : vc!.play()))]));
}
