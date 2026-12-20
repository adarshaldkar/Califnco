import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;

  const ApiException({
    required this.statusCode,
    required this.code,
    required this.message,
  });

  @override
  String toString() => 'ApiException($statusCode, $code): $message';
}

class ApiClient {
  final http.Client _httpClient;
  final FirebaseAuth _auth;

  ApiClient({http.Client? httpClient, FirebaseAuth? auth})
      : _httpClient = httpClient ?? http.Client(),
        _auth = auth ?? FirebaseAuth.instance;

  Future<Map<String, dynamic>> post(
    String path,
    Map<String, dynamic> body,
  ) async {
    return _send('POST', path, body);
  }

  Future<Map<String, dynamic>> patch(
    String path,
    Map<String, dynamic> body,
  ) async {
    return _send('PATCH', path, body);
  }

  Future<Map<String, dynamic>> get(String path) async {
    return _send('GET', path, null);
  }

  Future<Map<String, dynamic>> _send(
    String method,
    String path,
    Map<String, dynamic>? body,
  ) async {
    final user = _auth.currentUser;
    if (user == null) {
      throw const ApiException(
        statusCode: 401,
        code: 'UNAUTHENTICATED',
        message: 'Please sign in before performing this action.',
      );
    }

    final token = await user.getIdToken();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final headers = <String, String>{
      'Authorization': 'Bearer $token',
      'Content-Type': 'application/json',
    };

    late http.Response response;
    if (method == 'GET') {
      response = await _httpClient
          .get(uri, headers: headers)
          .timeout(AppConfig.apiTimeout);
    } else if (method == 'PATCH') {
      response = await _httpClient
          .patch(uri, headers: headers, body: jsonEncode(body ?? {}))
          .timeout(AppConfig.apiTimeout);
    } else {
      response = await _httpClient
          .post(uri, headers: headers, body: jsonEncode(body ?? {}))
          .timeout(AppConfig.apiTimeout);
    }

    final decoded = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }

    final errObj = decoded['error'] as Map<String, dynamic>?;
    throw ApiException(
      statusCode: response.statusCode,
      code: errObj?['code']?.toString() ?? 'REQUEST_FAILED',
      message: errObj?['message']?.toString() ??
          'Request failed with status ${response.statusCode}.',
    );
  }
}
