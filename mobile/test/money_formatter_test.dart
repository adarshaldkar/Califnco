import 'package:flutter_test/flutter_test.dart';
import 'package:aquapure_commerce/core/utils/money_formatter.dart';
import 'package:aquapure_commerce/features/catalog/models/product.dart';

void main() {
  test('MoneyFormatter formats Indian rupees and paise accurately', () {
    expect(MoneyFormatter.formatPaise(1299900), '₹12,999');
    expect(MoneyFormatter.formatPaise(49900), '₹499');
    expect(MoneyFormatter.formatPaise(125050), '₹1,250.50');
    expect(MoneyFormatter.formatPaise(10000000), '₹1,00,000');
  });

  test('Product.fromMap parses catalog payload cleanly', () {
    final p = Product.fromMap('AQP-PUR-001', {
      'sku': 'AQP-PUR-001',
      'name': 'AquaPure Pro 12L',
      'category': 'Water purifiers',
      'description': 'Demo purifier',
      'imageUrl': 'https://example.com/p.jpg',
      'imageAlt': 'Purifier',
      'retailPricePaise': 1299900,
      'availableStock': 30,
      'active': true,
      'specifications': {'Tank': '12L'},
    });
    expect(p.sku, 'AQP-PUR-001');
    expect(p.retailPricePaise, 1299900);
    expect(p.specifications['Tank'], '12L');
  });
}
