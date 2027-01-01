import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import '../../core/theme.dart';

/// Lists upcoming live classes and opens an interactive Live Classroom synced with
/// `/live-classroom/:id/*` (chat messages, raise hand, room status).
class LiveScreen extends StatelessWidget {
  final ApiClient api;
  const LiveScreen({super.key, required this.api});

  @override
  Widget build(BuildContext c) => AsyncList(
        load: () async => (await api.dio.get('/live/upcoming')).data,
        empty: 'No live classes for your purchased courses or exam preference yet.',
        item: (ctx, x) {
          final isLive = x['status'] == 'live';
          final isYt = (x['provider'] ?? '').toString().toLowerCase() == 'youtube';
          final examLabel = (x['examShort'] ?? x['examName'] ?? '').toString();
          final branchLabel = (x['branchCode'] ?? '').toString();
          final tag = [
            if (examLabel.isNotEmpty) '$examLabel${branchLabel.isNotEmpty ? ' · $branchLabel' : ''}',
            if (x['isPurchased'] == true) 'PURCHASED' else if (x['matchesPreference'] == true) 'FOR YOUR EXAM',
            if (isYt) 'YOUTUBE LIVE',
          ].join(' · ');
          final when = DateTime.tryParse(x['startsAt']?.toString() ?? '')?.toLocal().toString().split('.').first ?? '';
          final openable = x['canJoin'] == true || isLive || x['isPurchased'] == true || (x['accessType'] ?? '').toString().toLowerCase() == 'free';
          return Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: isLive ? const Color(0xFFDC2626) : const Color(0xFFFEE2E2),
                child: Icon(isYt ? Icons.play_circle_fill : Icons.radio, color: isLive ? Colors.white : Colors.redAccent),
              ),
              title: Text(x['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
              subtitle: Text('${tag.isNotEmpty ? '$tag\n' : ''}$when', maxLines: 2, overflow: TextOverflow.ellipsis),
              trailing: FilledButton(
                style: FilledButton.styleFrom(backgroundColor: isLive ? const Color(0xFF059669) : primaryIndigo),
                onPressed: openable
                    ? () => Navigator.push(
                          ctx,
                          MaterialPageRoute(
                            builder: (_) => LiveRoomScreen(
                              api: api,
                              id: x['id'].toString(),
                              title: x['title'].toString(),
                            ),
                          ),
                        )
                    : null,
                child: Text(isLive ? (isYt ? 'Watch' : 'Join') : 'Open'),
              ),
            ),
          );
        },
      );
}

class LiveRoomScreen extends StatefulWidget {
  final ApiClient api;
  final String id;
  final String title;
  const LiveRoomScreen({super.key, required this.api, required this.id, required this.title});
  @override
  State<LiveRoomScreen> createState() => _LiveRoomScreenState();
}

class _LiveRoomScreenState extends State<LiveRoomScreen> {
  final _chatCtrl = TextEditingController();
  Timer? _poll;
  Map<String, dynamic>? join;
  List<dynamic> messages = [];
  bool handRaised = false;
  String? err;

  @override
  void initState() {
    super.initState();
    _join();
  }

  @override
  void dispose() {
    _poll?.cancel();
    _chatCtrl.dispose();
    super.dispose();
  }

  Future<void> _join() async {
    try {
      final r = await widget.api.dio.post('/live-classroom/${widget.id}/join');
      final d = Map<String, dynamic>.from(r.data);
      if (!mounted) return;
      setState(() {
        join = d;
        handRaised = d['permissions']?['handRaised'] == true;
      });
      await _loadMessages();
      _poll = Timer.periodic(const Duration(seconds: 4), (_) => _loadMessages());
    } catch (_) {
      // Fallback to basic join endpoint
      try {
        final r = await widget.api.dio.post('/live/${widget.id}/join');
        if (mounted) setState(() => join = Map<String, dynamic>.from(r.data));
      } catch (e) {
        if (mounted) setState(() => err = formatApiError(e, fallback: 'Cannot join live classroom'));
      }
    }
  }

  Future<void> _loadMessages() async {
    try {
      final st = await widget.api.dio.get('/live-classroom/${widget.id}/status');
      final status = st.data is Map ? st.data['status']?.toString() : null;
      if (status != null && mounted) {
        setState(() {
          if (join != null) join!['status'] = status;
        });
      }
      if (status != null && status != 'live') {
        if (mounted) setState(() => messages = []);
        return;
      }
      final r = await widget.api.dio.get('/live-classroom/${widget.id}/messages');
      if (mounted) setState(() => messages = List<dynamic>.from(r.data));
    } catch (_) {
      // ignore poll blip
    }
  }

  Future<void> _send() async {
    final txt = _chatCtrl.text.trim();
    if (txt.isEmpty) return;
    _chatCtrl.clear();
    try {
      await widget.api.dio.post('/live-classroom/${widget.id}/messages', data: {'message': txt});
      _loadMessages();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _toggleHand() async {
    final next = !handRaised;
    setState(() => handRaised = next);
    try {
      await widget.api.dio.post('/live-classroom/${widget.id}/raise-hand', data: {'raised': next});
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        appBar: AppBar(
          title: Text(widget.title),
          actions: [
            if (join != null)
              IconButton(
                tooltip: handRaised ? 'Lower Hand' : 'Raise Hand',
                icon: Icon(Icons.pan_tool, color: handRaised ? Colors.amber : Colors.white),
                onPressed: _toggleHand,
              ),
          ],
        ),
        body: err != null
            ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
            : join == null
                ? const Center(child: CircularProgressIndicator())
                : Column(
                    children: [
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        color: navy,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('LIVE CLASSROOM CONNECTED', style: TextStyle(color: Color(0xFF5EEAD4), fontSize: 10.5, fontWeight: FontWeight.bold)),
                            Text(
                              'Room: ${join!['roomName'] ?? join!['room'] ?? widget.id} · ${join!['isHost'] == true ? 'Host' : 'Student'}',
                              style: const TextStyle(color: Colors.white, fontSize: 12.5),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              join!['isHost'] == true
                                  ? 'Live chat active while live · All student messages visible to host.'
                                  : join!['status'] == 'live'
                                      ? 'Your messages are visible ONLY to your teacher during this live class.'
                                      : 'Live chat opens only while the class is live.',
                              style: const TextStyle(color: Colors.white70, fontSize: 11),
                            ),
                            if ((join!['meetingReference'] ?? '').toString().trim().isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.1),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Row(
                                  children: [
                                    Icon(
                                      (join!['provider'] ?? '').toString().toLowerCase() == 'youtube'
                                          ? Icons.ondemand_video_rounded
                                          : Icons.link_rounded,
                                      color: Colors.redAccent,
                                      size: 18,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        (join!['provider'] ?? '').toString().toLowerCase() == 'youtube'
                                            ? 'YouTube Live Stream Linked'
                                            : 'Live Stream Link Ready',
                                        style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
                                      ),
                                    ),
                                    TextButton(
                                      onPressed: () {
                                        Clipboard.setData(ClipboardData(text: join!['meetingReference'].toString()));
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          const SnackBar(content: Text('Stream link copied — open in YouTube/browser.')),
                                        );
                                      },
                                      style: TextButton.styleFrom(foregroundColor: const Color(0xFF5EEAD4), padding: const EdgeInsets.symmetric(horizontal: 8), minimumSize: Size.zero),
                                      child: const Text('Copy Link', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      Expanded(
                        child: join!['status'] != 'live'
                            ? Center(
                                child: Text(
                                  join!['status'] == 'scheduled'
                                      ? 'Live chat will open when the teacher starts this live class.'
                                      : 'Live class ended. Chat is closed.',
                                  textAlign: TextAlign.center,
                                ),
                              )
                            : messages.isEmpty
                                ? Center(
                                    child: Text(
                                      join!['isHost'] == true
                                          ? 'No student messages yet.'
                                          : 'Ask your teacher — only your teacher can see it.',
                                      textAlign: TextAlign.center,
                                    ),
                                  )
                                : ListView.builder(
                                padding: const EdgeInsets.all(12),
                                itemCount: messages.length,
                                itemBuilder: (_, i) {
                                  final m = Map<String, dynamic>.from(messages[i]);
                                  return Card(
                                    child: ListTile(
                                      dense: true,
                                      title: Text(
                                        '${m['senderName'] ?? 'User'}${m['senderRole'] != 'student' ? ' (${m['senderRole']})' : ''}',
                                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: primaryIndigo),
                                      ),
                                      subtitle: Text(m['message']?.toString() ?? ''),
                                    ),
                                  );
                                },
                              ),
                      ),
                      SafeArea(
                        child: Padding(
                          padding: const EdgeInsets.all(8),
                          child: Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: _chatCtrl,
                                  enabled: join!['status'] == 'live',
                                  onSubmitted: (_) => _send(),
                                  decoration: InputDecoration(
                                    hintText: join!['status'] == 'live'
                                        ? (join!['isHost'] == true ? 'Reply to students...' : 'Message teacher (private)...')
                                        : 'Chat closed (not live)',
                                    isDense: true,
                                    border: const OutlineInputBorder(),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              IconButton.filled(onPressed: join!['status'] == 'live' ? _send : null, icon: const Icon(Icons.send)),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
      );
}
