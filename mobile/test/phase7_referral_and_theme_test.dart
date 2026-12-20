import 'package:flutter_test/flutter_test.dart';
import 'package:aquapure_commerce/features/auth/models/user_profile.dart';

void main() {
  test('UserProfile parses referral attribution fields safely', () {
    final profile = UserProfile.fromMap('uid_demo', {
      'email': 'customer@example.com',
      'name': 'Asha',
      'phone': '+919876543210',
      'role': 'customer',
      'status': 'active',
      'referralCode': 'AQUA-12AB34',
      'referredByCode': 'AQUA-99XY00',
      'referralCount': 3,
    });

    expect(profile.referralCode, 'AQUA-12AB34');
    expect(profile.referredByCode, 'AQUA-99XY00');
    expect(profile.referralCount, 3);

    final minimal = UserProfile.fromMap('uid_min', {
      'email': 'min@example.com',
    });
    expect(minimal.referralCode, isNull);
    expect(minimal.referredByCode, isNull);
    expect(minimal.referralCount, 0);
  });
}
