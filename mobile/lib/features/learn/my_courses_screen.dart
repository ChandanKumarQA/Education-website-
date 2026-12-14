import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import 'video_screen.dart';
import '../tests/test_list_screen.dart';

class MyCoursesScreen extends StatelessWidget {
  final ApiClient api;
  const MyCoursesScreen({super.key, required this.api});
  @override Widget build(BuildContext c) => AsyncList(
    load: () async => (await api.dio.get('/courses/mine')).data, empty: 'No purchased courses yet',
    item: (ctx, x) => Card(child: ListTile(title: Text(x['title']), subtitle: const Text('Lectures · Tests'),
      onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => CourseHubScreen(api: api, courseId: x['id'], title: x['title']))))));
}

class CourseHubScreen extends StatelessWidget {
  final ApiClient api; final String courseId, title;
  const CourseHubScreen({super.key, required this.api, required this.courseId, required this.title});
  @override Widget build(BuildContext c) => DefaultTabController(length: 2, child: Scaffold(
    appBar: AppBar(title: Text(title), bottom: const TabBar(tabs: [Tab(text: 'Lectures'), Tab(text: 'Tests')])),
    body: TabBarView(children: [
      AsyncList(load: () async => (await api.dio.get('/courses/$courseId/content')).data, empty: 'No lectures yet',
        item: (ctx, x) => ListTile(title: Text(x['lecture']), subtitle: Text('${x['subject']} › ${x['chapter']} › ${x['topic']}'), leading: const Icon(Icons.play_circle),
          onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => VideoScreen(api: api, lectureId: x['lectureId'], title: x['lecture']))))),
      TestListScreen(api: api, courseId: courseId),
    ])));
}
