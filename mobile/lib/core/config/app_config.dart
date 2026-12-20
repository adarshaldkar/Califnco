class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://aquapure-admin-nine.vercel.app',
  );

  static const Duration apiTimeout = Duration(seconds: 15);
}
