import '../../catalog/models/product.dart';

class CartItem {
  final String sku;
  final String name;
  final String category;
  final String imageUrl;
  final int unitPricePaise;
  final int minOrderQty;
  final int availableStock;
  final int qty;

  const CartItem({
    required this.sku,
    required this.name,
    required this.category,
    required this.imageUrl,
    required this.unitPricePaise,
    required this.minOrderQty,
    required this.availableStock,
    required this.qty,
  });

  int get lineTotalPaise => unitPricePaise * qty;

  CartItem copyWith({
    int? unitPricePaise,
    int? minOrderQty,
    int? availableStock,
    int? qty,
  }) {
    return CartItem(
      sku: sku,
      name: name,
      category: category,
      imageUrl: imageUrl,
      unitPricePaise: unitPricePaise ?? this.unitPricePaise,
      minOrderQty: minOrderQty ?? this.minOrderQty,
      availableStock: availableStock ?? this.availableStock,
      qty: qty ?? this.qty,
    );
  }

  Map<String, dynamic> toJson() => {
        'sku': sku,
        'name': name,
        'category': category,
        'imageUrl': imageUrl,
        'unitPricePaise': unitPricePaise,
        'minOrderQty': minOrderQty,
        'availableStock': availableStock,
        'qty': qty,
      };

  factory CartItem.fromJson(Map<String, dynamic> json) {
    return CartItem(
      sku: json['sku'].toString(),
      name: json['name'].toString(),
      category: json['category'].toString(),
      imageUrl: json['imageUrl'].toString(),
      unitPricePaise: (json['unitPricePaise'] as num).toInt(),
      minOrderQty: (json['minOrderQty'] as num).toInt(),
      availableStock: (json['availableStock'] as num).toInt(),
      qty: (json['qty'] as num).toInt(),
    );
  }

  factory CartItem.fromProduct({
    required Product product,
    required int unitPricePaise,
    required int minOrderQty,
    required int qty,
  }) {
    return CartItem(
      sku: product.sku,
      name: product.name,
      category: product.category,
      imageUrl: product.imageUrl,
      unitPricePaise: unitPricePaise,
      minOrderQty: minOrderQty,
      availableStock: product.availableStock,
      qty: qty,
    );
  }
}
