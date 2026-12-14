import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';

/// Lists upcoming classes and fetches a join token from the backend. Rendering the room itself uses the
/// livekit_client package (add `livekit_client` and connect with url+token below).
class LiveScreen extends StatelessWidget {
  final ApiClient api;
  const LiveScreen({super.key, required this.api});
  @override Widget build(BuildContext c) => AsyncList(
    load: () async => (await api.dio.get('/live/upcoming')).data, empty: 'No upcoming live classes',
    item: (ctx, x) => Card(child: ListTile(title: Text(x['title']), subtitle: Text(DateTime.parse(x['startsAt']).toLocal().toString()),
      trailing: FilledButton(onPressed: x['canJoin'] == true ? () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => LiveRoomScreen(api: api, id: x['id'], title: x['title']))) : null, child: const Text('Join')))));
}
class LiveRoomScreen extends StatefulWidget {
  final ApiClient api; final String id, title;
  const LiveRoomScreen({super.key, required this.api, required this.id, required this.title});
  @override State<LiveRoomScreen> createState() => _S();
}
class _S extends State<LiveRoomScreen> {
  Map<String, dynamic>? join; String? err;
  @override void initState() { super.initState(); widget.api.dio.post('/live/${widget.id}/join').then((r) => setState(() => join = Map<String, dynamic>.from(r.data))).catchError((_) => setState(() => err = 'Cannot join')); }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: Text(widget.title)), body: Center(child: err != null ? Text(err!) : join == null ? const CircularProgressIndicator() : Text('Connected as ${join!['role']}. Room ${join!['room']}\n(wire livekit_client here with url+token)', textAlign: TextAlign.center)));
}
