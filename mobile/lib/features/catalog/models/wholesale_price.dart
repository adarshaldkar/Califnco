class WholesalePrice {
  final String sku;
  final int wholesalePricePaise;
  final int minOrderQty;

  const WholesalePrice({
    required this.sku,
    required this.wholesalePricePaise,
    required this.minOrderQty,
  });

  factory WholesalePrice.fromMap(String id, Map<String, dynamic> map) {
    return WholesalePrice(
      sku: map['sku']?.toString() ?? id,
      wholesalePricePaise: (map['wholesalePricePaise'] as num?)?.toInt() ?? 0,
      minOrderQty: (map['minOrderQty'] as num?)?.toInt() ?? 5,
    );
  }
}
