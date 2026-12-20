import 'package:flutter_test/flutter_test.dart';
import 'package:aquapure_commerce/features/auth/models/user_profile.dart';

void main() {
  test('UserProfile helpers classify customer, pending, rejected, and approved dealer accurately', () {
    final customer = UserProfile.fromMap('u1', {
      'email': 'c@example.com',
      'name': 'Customer',
      'phone': '+919876543210',
      'role': 'customer',
      'status': 'active',
    });
    expect(customer.isActiveCustomer, true);
    expect(customer.isApprovedDealer, false);

    final pending = UserProfile.fromMap('u2', {
      'email': 'd1@example.com',
      'name': 'Pending',
      'phone': '+919876543210',
      'role': 'dealer',
      'status': 'pending',
    });
    expect(pending.isPendingDealer, true);
    expect(pending.isApprovedDealer, false);

    final rejected = UserProfile.fromMap('u3', {
      'email': 'd2@example.com',
      'name': 'Rejected',
      'phone': '+919876543210',
      'role': 'dealer',
      'status': 'rejected',
    });
    expect(rejected.isRejectedDealer, true);
    expect(rejected.isApprovedDealer, false);

    final approved = UserProfile.fromMap('u4', {
      'email': 'd3@example.com',
      'name': 'Approved',
      'phone': '+919876543210',
      'role': 'dealer',
      'status': 'active',
    });
    expect(approved.isApprovedDealer, true);
  });
}
