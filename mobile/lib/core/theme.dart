import 'package:flutter/material.dart';
const navy = Color(0xFF0B1F3A);
ThemeData buildTheme() => ThemeData(
  useMaterial3: true,
  colorScheme: ColorScheme.fromSeed(seedColor: navy, primary: navy, secondary: const Color(0xFF1E88E5)),
  cardTheme: CardThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
  inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
);
