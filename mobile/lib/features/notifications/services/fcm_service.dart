import 'dart:async';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import '../../../core/network/api_client.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  debugPrint('FCM background message received: ${message.messageId}');
}

class FcmService {
  static StreamSubscription<String>? _regSub;
  static StreamSubscription<String>? _tokenSub;
  static StreamSubscription<RemoteMessage>? _foregroundSub;
  static String? _lastRegisteredFid;
  static String? _lastRegisteredToken;
  static String? _activeUid;

  static Future<void> _registerTarget(
    ApiClient api, {
    required String value,
    required String targetType,
  }) async {
    final normalized = value.trim();
    if (normalized.length < 11) return;
    if (targetType == 'fid' && normalized == _lastRegisteredFid) return;
    if (targetType == 'token' && normalized == _lastRegisteredToken) return;

    try {
      await api.post('/api/devices/register', {
        if (targetType == 'fid') 'fid': normalized else 'fcmToken': normalized,
        'targetType': targetType,
        'platform': 'android',
      });
      if (targetType == 'fid') {
        _lastRegisteredFid = normalized;
      } else {
        _lastRegisteredToken = normalized;
      }
    } catch (e) {
      debugPrint('FCM $targetType register failed: $e');
    }
  }

  static Future<void> syncForSignedInUser({
    required String uid,
    required ApiClient api,
    void Function(String title, String body)? onForegroundAlert,
  }) async {
    if (_activeUid == uid && (_regSub != null || _tokenSub != null)) {
      return;
    }
    _activeUid = uid;

    try {
      final messaging = FirebaseMessaging.instance;
      final settings = await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      if (settings.authorizationStatus == AuthorizationStatus.denied) {
        debugPrint('FCM notification permission denied by user.');
      }

      // Subscribe to onRegistered BEFORE calling register() per Firebase Messaging 17.x docs
      await _regSub?.cancel();
      _regSub = messaging.onRegistered.listen((newFid) async {
        await _registerTarget(api, value: newFid, targetType: 'fid');
      });

      await _tokenSub?.cancel();
      // ignore: deprecated_member_use
      _tokenSub = messaging.onTokenRefresh.listen((newToken) async {
        await _registerTarget(api, value: newToken, targetType: 'token');
      });

      await _foregroundSub?.cancel();
      _foregroundSub = FirebaseMessaging.onMessage.listen((msg) {
        final title = msg.notification?.title ?? 'AquaPure Notification';
        final body = msg.notification?.body ?? '';
        onForegroundAlert?.call(title, body);
      });

      // Fallback: getToken() returns the live FCM registration token immediately if onRegistered is silent.
      try {
        // ignore: deprecated_member_use
        final token = await messaging.getToken();
        if (token != null && token.trim().length >= 11) {
          await _registerTarget(api, value: token, targetType: 'token');
        }
      } catch (e) {
        debugPrint('FCM getToken fallback warning: $e');
      }

      await messaging.register();
    } catch (e) {
      debugPrint('FCM setup warning: $e');
    }
  }

  static Future<void> unregisterBeforeSignOut(ApiClient api) async {
    try {
      await _regSub?.cancel();
      _regSub = null;
      await _tokenSub?.cancel();
      _tokenSub = null;
      await _foregroundSub?.cancel();
      _foregroundSub = null;
      _activeUid = null;

      final fid = _lastRegisteredFid;
      final token = _lastRegisteredToken;
      _lastRegisteredFid = null;
      _lastRegisteredToken = null;
      if (fid != null && fid.length >= 11) {
        await api.post('/api/devices/unregister', {'fid': fid});
      }
      if (token != null && token.length >= 11) {
        await api.post('/api/devices/unregister', {'fcmToken': token});
      }
      await FirebaseMessaging.instance.unregister();
    } catch (e) {
      debugPrint('FCM unregister warning (ignored on sign-out): $e');
    }
  }
}
