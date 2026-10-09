class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://192.168.1.49:81',
  );

  // Optional endpoint; keep empty when backend does not expose export API.
  static const String misLocatedExportEndpoint = String.fromEnvironment(
    'MIS_LOCATED_EXPORT_ENDPOINT',
    defaultValue: '',
  );
}
