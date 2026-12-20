class UserProfile {
  final String uid;
  final String email;
  final String name;
  final String phone;
  final String role; // customer | dealer | admin
  final String status; // active | pending | rejected | disabled
  final String? businessName;
  final String? referralCode;
  final String? referredByCode;
  final int referralCount;

  const UserProfile({
    required this.uid,
    required this.email,
    required this.name,
    required this.phone,
    required this.role,
    required this.status,
    this.businessName,
    this.referralCode,
    this.referredByCode,
    this.referralCount = 0,
  });

  bool get isApprovedDealer => role == 'dealer' && status == 'active';
  bool get isPendingDealer => role == 'dealer' && status == 'pending';
  bool get isRejectedDealer => role == 'dealer' && status == 'rejected';
  bool get isActiveCustomer => role == 'customer' && status == 'active';

  factory UserProfile.fromMap(String uid, Map<String, dynamic> map) {
    final rawCount = map['referralCount'];
    return UserProfile(
      uid: uid,
      email: map['email']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      phone: map['phone']?.toString() ?? '',
      role: map['role']?.toString() ?? 'customer',
      status: map['status']?.toString() ?? 'active',
      businessName: map['businessName']?.toString(),
      referralCode: map['referralCode']?.toString(),
      referredByCode: map['referredByCode']?.toString(),
      referralCount: rawCount is int ? rawCount : (int.tryParse('$rawCount') ?? 0),
    );
  }
}
