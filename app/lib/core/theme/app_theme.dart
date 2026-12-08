import 'package:flutter/material.dart';

/// Brand colors lifted from the S-TAXI Kovilpatti logo:
/// the red "S", black wordmark, and yellow/black checkered strip.
class AppColors {
  static const Color primaryRed = Color(0xFFE2231A);
  static const Color black = Color(0xFF1A1A1A);
  static const Color checkeredYellow = Color(0xFFF5C518);
  static const Color background = Color(0xFFF8F8F8);
  static const Color success = Color(0xFF2E8B57);
  static const Color error = Color(0xFFD32F2F);
}

class AppTheme {
  static ThemeData get light {
    final base = ThemeData.light(useMaterial3: true);
    return base.copyWith(
      colorScheme: base.colorScheme.copyWith(
        primary: AppColors.primaryRed,
        secondary: AppColors.checkeredYellow,
        error: AppColors.error,
      ),
      scaffoldBackgroundColor: AppColors.background,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.black,
        foregroundColor: Colors.white,
        centerTitle: true,
        elevation: 0,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryRed,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 24),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide.none,
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      ),
      useMaterial3: true,
    );
  }
}
