import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/utils/money_formatter.dart';
import '../../auth/models/user_profile.dart';
import '../../checkout/screens/checkout_screen.dart';
import '../state/cart_controller.dart';

class CartScreen extends ConsumerWidget {
  final UserProfile profile;

  const CartScreen({super.key, required this.profile});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final items = ref.watch(cartControllerProvider(profile.uid));
    final totalPaise = items.fold<int>(0, (acc, e) => acc + e.lineTotalPaise);

    return Scaffold(
      appBar: AppBar(title: Text('Cart (${items.length})')),
      body: items.isEmpty
          ? const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.shopping_cart_outlined, size: 64, color: Colors.grey),
                    SizedBox(height: 12),
                    Text('Your cart is empty. Browse purifiers & spares to add items.'),
                  ],
                ),
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final item = items[index];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: CachedNetworkImage(
                            imageUrl: item.imageUrl,
                            width: 68,
                            height: 68,
                            fit: BoxFit.cover,
                            errorWidget: (_, _, _) => Container(
                              width: 68,
                              height: 68,
                              color: Colors.teal.shade50,
                              child: const Icon(Icons.water_drop_rounded),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.name,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${MoneyFormatter.formatPaise(item.unitPricePaise)} each',
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    onPressed: () => ref
                                        .read(cartControllerProvider(profile.uid).notifier)
                                        .updateQuantity(item.sku, item.qty - 1),
                                    icon: const Icon(Icons.remove_circle_outline),
                                  ),
                                  Text(
                                    '${item.qty}',
                                    style: const TextStyle(fontWeight: FontWeight.bold),
                                  ),
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    onPressed: item.qty < item.availableStock
                                        ? () => ref
                                            .read(cartControllerProvider(profile.uid).notifier)
                                            .updateQuantity(item.sku, item.qty + 1)
                                        : null,
                                    icon: const Icon(Icons.add_circle_outline),
                                  ),
                                  const Spacer(),
                                  Text(
                                    MoneyFormatter.formatPaise(item.lineTotalPaise),
                                    style: const TextStyle(fontWeight: FontWeight.bold),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Remove',
                          onPressed: () => ref
                              .read(cartControllerProvider(profile.uid).notifier)
                              .removeItem(item.sku),
                          icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
      bottomNavigationBar: items.isEmpty
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => CheckoutScreen(profile: profile),
                      ),
                    );
                  },
                  child: Text(
                    'Proceed to Checkout • ${MoneyFormatter.formatPaise(totalPaise)}',
                  ),
                ),
              ),
            ),
    );
  }
}
