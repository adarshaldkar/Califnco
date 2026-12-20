class SavedAddress {
  final String id;
  final String label;
  final String recipient;
  final String phone;
  final String line1;
  final String city;
  final String state;
  final String pin;
  final double latitude;
  final double longitude;
  final bool isDefault;

  const SavedAddress({
    required this.id,
    required this.label,
    required this.recipient,
    required this.phone,
    required this.line1,
    required this.city,
    required this.state,
    required this.pin,
    required this.latitude,
    required this.longitude,
    this.isDefault = false,
  });

  static bool isValidPin(String pin) => RegExp(r'^[1-9][0-9]{5}$').hasMatch(pin.trim());
  static bool isValidPhone(String phone) =>
      RegExp(r'^\+?[0-9]{10,15}$').hasMatch(phone.trim());
  static bool isValidCoordinates(double lat, double lng) =>
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  Map<String, dynamic> toCheckoutPayload() => {
        'label': label.trim(),
        'recipient': recipient.trim(),
        'phone': phone.trim(),
        'line1': line1.trim(),
        'city': city.trim(),
        'state': state.trim(),
        'pin': pin.trim(),
        'latitude': latitude,
        'longitude': longitude,
      };

  factory SavedAddress.fromMap(String id, Map<String, dynamic> map) {
    return SavedAddress(
      id: id,
      label: map['label']?.toString() ?? 'Delivery',
      recipient: map['recipient']?.toString() ?? '',
      phone: map['phone']?.toString() ?? '',
      line1: map['line1']?.toString() ?? '',
      city: map['city']?.toString() ?? '',
      state: map['state']?.toString() ?? '',
      pin: map['pin']?.toString() ?? '',
      latitude: (map['latitude'] as num?)?.toDouble() ?? 13.0213,
      longitude: (map['longitude'] as num?)?.toDouble() ?? 80.2231,
      isDefault: map['isDefault'] == true,
    );
  }
}
