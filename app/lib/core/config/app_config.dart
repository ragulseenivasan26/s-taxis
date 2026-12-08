/// Build-time config. Override with:
///   flutter run --dart-define=API_BASE_URL=https://your-backend.example.com
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8000', // Android emulator -> host machine
  );
}
