import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';

/// Stores downloaded recorded lecture videos strictly inside the app's private
/// internal directory (Application Support). Never exported to Gallery, Downloads,
/// or public external storage.
class OfflineVideoEntry {
  final String lectureId;
  final String title;
  final String filePath;
  final int sizeBytes;
  final DateTime savedAt;

  const OfflineVideoEntry({
    required this.lectureId,
    required this.title,
    required this.filePath,
    required this.sizeBytes,
    required this.savedAt,
  });

  Map<String, dynamic> toJson() => {
        'lectureId': lectureId,
        'title': title,
        'filePath': filePath,
        'sizeBytes': sizeBytes,
        'savedAt': savedAt.toIso8601String(),
      };

  static OfflineVideoEntry fromJson(Map<String, dynamic> json) => OfflineVideoEntry(
        lectureId: json['lectureId']?.toString() ?? '',
        title: json['title']?.toString() ?? 'Lecture',
        filePath: json['filePath']?.toString() ?? '',
        sizeBytes: int.tryParse(json['sizeBytes']?.toString() ?? '0') ?? 0,
        savedAt: DateTime.tryParse(json['savedAt']?.toString() ?? '') ?? DateTime.now(),
      );
}

class OfflineVideoStore {
  static Future<Directory> _baseDir() async {
    final support = await getApplicationSupportDirectory();
    final dir = Directory('${support.path}/offline_videos');
    if (!await dir.exists()) await dir.create(recursive: true);
    return dir;
  }

  static Future<File> _indexFile() async {
    final dir = await _baseDir();
    return File('${dir.path}/index.json');
  }

  static String _safeId(String lectureId) => lectureId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');

  static Future<List<OfflineVideoEntry>> list() async {
    try {
      final f = await _indexFile();
      if (!await f.exists()) return [];
      final raw = jsonDecode(await f.readAsString());
      if (raw is! List) return [];
      final entries = <OfflineVideoEntry>[];
      for (final item in raw) {
        if (item is Map) {
          final e = OfflineVideoEntry.fromJson(Map<String, dynamic>.from(item));
          if (e.filePath.isNotEmpty && await File(e.filePath).exists()) {
            entries.add(e);
          }
        }
      }
      entries.sort((a, b) => b.savedAt.compareTo(a.savedAt));
      return entries;
    } catch (_) {
      return [];
    }
  }

  static Future<void> _saveIndex(List<OfflineVideoEntry> entries) async {
    final f = await _indexFile();
    await f.writeAsString(jsonEncode(entries.map((e) => e.toJson()).toList()));
  }

  static Future<File?> getLocalFile(String lectureId) async {
    final entries = await list();
    for (final e in entries) {
      if (e.lectureId == lectureId) {
        final f = File(e.filePath);
        if (await f.exists()) return f;
      }
    }
    return null;
  }

  static Future<OfflineVideoEntry> download({
    required String lectureId,
    required String title,
    required String url,
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    final dir = await _baseDir();
    final safe = _safeId(lectureId);
    final partFile = File('${dir.path}/$safe.part');
    final finalFile = File('${dir.path}/$safe.mp4');

    try {
      await Dio().download(
        url,
        partFile.path,
        cancelToken: cancelToken,
        onReceiveProgress: onProgress,
      );
      if (await finalFile.exists()) await finalFile.delete();
      await partFile.rename(finalFile.path);
      final stat = await finalFile.stat();

      final entry = OfflineVideoEntry(
        lectureId: lectureId,
        title: title,
        filePath: finalFile.path,
        sizeBytes: stat.size,
        savedAt: DateTime.now(),
      );
      final existing = await list();
      final updated = [entry, ...existing.where((e) => e.lectureId != lectureId)];
      await _saveIndex(updated);
      return entry;
    } catch (e) {
      if (await partFile.exists()) {
        await partFile.delete().catchError((_) => partFile);
      }
      rethrow;
    }
  }

  static Future<void> remove(String lectureId) async {
    final existing = await list();
    for (final e in existing.where((x) => x.lectureId == lectureId)) {
      final f = File(e.filePath);
      if (await f.exists()) await f.delete().catchError((_) => f);
    }
    await _saveIndex(existing.where((x) => x.lectureId != lectureId).toList());
  }
}
