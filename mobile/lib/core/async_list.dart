import 'package:flutter/material.dart';

/// Loading / error / empty / data states for any list fetched from the API.
class AsyncList extends StatefulWidget {
  final Future<List<dynamic>> Function() load;
  final Widget Function(BuildContext, Map<String, dynamic>) item;
  final String empty;
  const AsyncList({super.key, required this.load, required this.item, this.empty = 'Nothing here yet'});
  @override State<AsyncList> createState() => _AsyncListState();
}
class _AsyncListState extends State<AsyncList> {
  late Future<List<dynamic>> _f = widget.load();
  Future<void> _reload() async { setState(() => _f = widget.load()); await _f; }
  @override Widget build(BuildContext c) => FutureBuilder<List<dynamic>>(future: _f, builder: (ctx, s) {
    if (s.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
    if (s.hasError) return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [const Text('Something went wrong'), TextButton(onPressed: _reload, child: const Text('Retry'))]));
    final d = s.data!;
    if (d.isEmpty) return Center(child: Text(widget.empty));
    return RefreshIndicator(onRefresh: _reload, child: ListView.builder(itemCount: d.length, itemBuilder: (_, i) => widget.item(ctx, Map<String, dynamic>.from(d[i]))));
  });
}
