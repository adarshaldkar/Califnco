import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:aquapure_commerce/features/addresses/models/saved_address.dart';
import 'package:aquapure_commerce/features/cart/state/cart_controller.dart';
import 'package:aquapure_commerce/features/catalog/models/product.dart';
import 'package:aquapure_commerce/features/catalog/state/catalog_controller.dart';

Product _mockProduct({
  required String sku,
  required String name,
  required String category,
  required int price,
  int stock = 20,
}) {
  return Product(
    sku: sku,
    name: name,
    category: category,
    description: 'Demo water product description',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/$sku.jpg',
    imageAlt: name,
    retailPricePaise: price,
    availableStock: stock,
    active: true,
    specifications: const {},
  );
}

void main() {
  test('applyCatalogFilters filters by category/search and sorts price', () {
    final items = [
      _mockProduct(
        sku: 'AQP-PUR-001',
        name: 'AquaPure Pro 12L',
        category: 'Water purifiers',
        price: 1299900,
      ),
      _mockProduct(
        sku: 'AQP-PMP-001',
        name: 'Booster Pump 75 GPD',
        category: 'Pumps',
        price: 189900,
      ),
      _mockProduct(
        sku: 'AQP-FLT-001',
        name: 'Spun Filter 5 Micron',
        category: 'Filters',
        price: 24900,
      ),
    ];

    final filtered = applyCatalogFilters(
      products: items,
      filter: const CatalogFilterState(
        selectedCategory: 'Pumps',
        searchQuery: '75',
      ),
    );
    expect(filtered.length, 1);
    expect(filtered.first.sku, 'AQP-PMP-001');

    final sortedAsc = applyCatalogFilters(
      products: items,
      filter: const CatalogFilterState(sortOrder: CatalogSortOrder.priceLowToHigh),
    );
    expect(sortedAsc.map((e) => e.sku).toList(), [
      'AQP-FLT-001',
      'AQP-PMP-001',
      'AQP-PUR-001',
    ]);
  });

  test('SavedAddress validates Indian PIN, phone, and coordinate bounds', () {
    expect(SavedAddress.isValidPin('600015'), true);
    expect(SavedAddress.isValidPin('012345'), false);
    expect(SavedAddress.isValidPin('60001'), false);
    expect(SavedAddress.isValidPhone('+919876543210'), true);
    expect(SavedAddress.isValidPhone('12345'), false);
    expect(SavedAddress.isValidCoordinates(13.0213, 80.2231), true);
    expect(SavedAddress.isValidCoordinates(95.0, 80.2231), false);
  });

  test('CartController adds, merges, updates, and clears items keyed by UID', () async {
    SharedPreferences.setMockInitialValues({});
    final cart = CartController('cust_test_1');
    final prod = _mockProduct(
      sku: 'AQP-PUR-001',
      name: 'AquaPure Pro 12L',
      category: 'Water purifiers',
      price: 1299900,
      stock: 10,
    );

    cart.addItem(product: prod, unitPricePaise: 949900, minOrderQty: 5, qty: 5);
    expect(cart.state.length, 1);
    expect(cart.state.first.qty, 5);

    cart.addItem(product: prod, unitPricePaise: 949900, minOrderQty: 5, qty: 2);
    expect(cart.state.first.qty, 7);

    // Reducing below dealer minOrderQty removes item
    cart.updateQuantity('AQP-PUR-001', 4);
    expect(cart.state, isEmpty);

    cart.addItem(product: prod, unitPricePaise: 1299900, minOrderQty: 1, qty: 2);
    expect(cart.state.length, 1);
    await cart.clearCart();
    expect(cart.state, isEmpty);
  });
}
