class Product {
  final String sku;
  final String name;
  final String category;
  final String description;
  final String imageUrl;
  final String imageAlt;
  final int retailPricePaise;
  final int availableStock;
  final bool active;
  final Map<String, String> specifications;

  const Product({
    required this.sku,
    required this.name,
    required this.category,
    required this.description,
    required this.imageUrl,
    required this.imageAlt,
    required this.retailPricePaise,
    required this.availableStock,
    required this.active,
    required this.specifications,
  });

  factory Product.fromMap(String id, Map<String, dynamic> map) {
    final rawSpecs = map['specifications'];
    final specs = <String, String>{};
    if (rawSpecs is Map) {
      rawSpecs.forEach((key, value) {
        specs[key.toString()] = value.toString();
      });
    }

    return Product(
      sku: map['sku']?.toString() ?? id,
      name: map['name']?.toString() ?? '',
      category: map['category']?.toString() ?? '',
      description: map['description']?.toString() ?? '',
      imageUrl: map['imageUrl']?.toString() ?? '',
      imageAlt: map['imageAlt']?.toString() ?? '',
      retailPricePaise: (map['retailPricePaise'] as num?)?.toInt() ?? 0,
      availableStock: (map['availableStock'] as num?)?.toInt() ?? 0,
      active: map['active'] == true,
      specifications: specs,
    );
  }
}
