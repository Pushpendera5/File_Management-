import 'package:flutter/material.dart';

class AppTheme {
  // Tactical Army Color Palette
  static const Color armyOlive = Color(0xFF38472B); // Primary Olive Green
  static const Color armyOliveDark = Color(0xFF232E1A); // Dark Olive
  static const Color armyOliveLight = Color(0xFF4C5D3C); // Light Olive
  static const Color tacticalGold = Color(0xFFC5A059); // Tactical Gold Accent
  static const Color tacticalGoldLight = Color(0xFFE5C887);
  static const Color background = Color(
    0xFFF2F5F0,
  ); // Crisp Light Military Background
  static const Color cardBackground = Colors.white;

  static ThemeData get light {
    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: armyOlive,
      onPrimary: Colors.white,
      secondary: tacticalGold,
      onSecondary: Color(0xFF1E2616),
      error: Color(0xFFB71C1C),
      onError: Colors.white,
      surface: cardBackground,
      onSurface: Color(0xFF1E2616),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: background,
      appBarTheme: const AppBarTheme(
        backgroundColor: armyOlive,
        foregroundColor: Colors.white,
        elevation: 2,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: Colors.white,
          fontSize: 19,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
        ),
      ),
      cardTheme: CardThemeData(
        color: cardBackground,
        elevation: 2,
        shadowColor: armyOlive.withValues(alpha: 0.15),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(color: armyOlive.withValues(alpha: 0.12), width: 1),
        ),
        margin: const EdgeInsets.symmetric(vertical: 8, horizontal: 0),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: armyOlive.withValues(alpha: 0.25)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: armyOlive.withValues(alpha: 0.25)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: armyOlive, width: 2),
        ),
        labelStyle: TextStyle(
          color: armyOlive.withValues(alpha: 0.8),
          fontSize: 14,
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 14,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: armyOlive,
          foregroundColor: Colors.white,
          elevation: 3,
          shadowColor: armyOlive.withValues(alpha: 0.3),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          textStyle: const TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 15,
            letterSpacing: 0.5,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
          side: const BorderSide(color: armyOlive, width: 1.5),
          foregroundColor: armyOlive,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          textStyle: const TextStyle(fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}
