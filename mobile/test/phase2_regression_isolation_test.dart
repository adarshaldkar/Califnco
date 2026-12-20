import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:aquapure_commerce/features/cart/state/cart_controller.dart';
import 'package:aquapure_commerce/features/catalog/models/product.dart';

Product _sampleProduct(String sku, int pricePaise) {
  return Product(
    sku: sku,
    name: 'Product $sku',
    category: 'Water purifiers',
    description: 'Demo product',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/$sku.jpg',
    imageAlt: sku,
    retailPricePaise: pricePaise,
    availableStock: 20,
    active: true,
    specifications: const {},
  );
}

void main() {
  test('UID-scoped cart persists across reloads and isolates customer vs dealer', () async {
    SharedPreferences.setMockInitialValues({});

    final customerCart = CartController('customer_uid_1');
    customerCart.addItem(
      product: _sampleProduct('AQP-PUR-001', 1299900),
      unitPricePaise: 1299900,
      minOrderQty: 1,
      qty: 2,
    );
    await Future<void>.delayed(const Duration(milliseconds: 20));

    // Dealer on same device sees isolated empty cart initially
    final dealerCart = CartController('dealer_uid_2');
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(dealerCart.state, isEmpty);

    dealerCart.addItem(
      product: _sampleProduct('AQP-PUR-001', 1299900),
      unitPricePaise: 949900,
      minOrderQty: 5,
      qty: 5,
    );
    await Future<void>.delayed(const Duration(milliseconds: 20));

    // Reopening app as customer restores customer's exact cart & pricing
    final reopenedCustomerCart = CartController('customer_uid_1');
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(reopenedCustomerCart.state.length, 1);
    expect(reopenedCustomerCart.state.first.qty, 2);
    expect(reopenedCustomerCart.state.first.unitPricePaise, 1299900);

    // Reopening app as dealer restores dealer's separate bulk cart
    final reopenedDealerCart = CartController('dealer_uid_2');
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(reopenedDealerCart.state.length, 1);
    expect(reopenedDealerCart.state.first.qty, 5);
    expect(reopenedDealerCart.state.first.unitPricePaise, 949900);
  });
}
