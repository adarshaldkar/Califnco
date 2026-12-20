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
  static StreamSubscription<RemoteMessage>? _foregroundSub;
  static String? _lastRegisteredFid;
  static String? _activeUid;

  static Future<void> syncForSignedInUser({
    required String uid,
    required ApiClient api,
    void Function(String title, String body)? onForegroundAlert,
  }) async {
    if (_activeUid == uid && _regSub != null) {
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
        final normalized = newFid.trim();
        if (normalized.length < 11 || normalized == _lastRegisteredFid) return;
        _lastRegisteredFid = normalized;
        try {
          await api.post('/api/devices/register', {
            'fid': normalized,
            'targetType': 'fid',
            'platform': 'android',
          });
        } catch (e) {
          debugPrint('FCM FID register failed: $e');
        }
      });

      await _foregroundSub?.cancel();
      _foregroundSub = FirebaseMessaging.onMessage.listen((msg) {
        final title = msg.notification?.title ?? 'AquaPure Notification';
        final body = msg.notification?.body ?? '';
        onForegroundAlert?.call(title, body);
      });

      await messaging.register();
    } catch (e) {
      debugPrint('FCM setup warning: $e');
    }
  }

  static Future<void> unregisterBeforeSignOut(ApiClient api) async {
    try {
      await _regSub?.cancel();
      _regSub = null;
      await _foregroundSub?.cancel();
      _foregroundSub = null;
      _activeUid = null;

      final fid = _lastRegisteredFid;
      _lastRegisteredFid = null;
      if (fid != null && fid.length >= 11) {
        await api.post('/api/devices/unregister', {
          'fid': fid,
        });
      }
      await FirebaseMessaging.instance.unregister();
    } catch (e) {
      debugPrint('FCM unregister warning (ignored on sign-out): $e');
    }
  }
}
