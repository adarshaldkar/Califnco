import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/utils/money_formatter.dart';
import '../../auth/models/user_profile.dart';
import '../../cart/screens/cart_screen.dart';
import '../../cart/state/cart_controller.dart';
import '../models/product.dart';
import '../models/wholesale_price.dart';
import '../widgets/image_lightbox.dart';

class ProductDetailScreen extends ConsumerStatefulWidget {
  final UserProfile profile;
  final Product product;
  final WholesalePrice? wholesalePrice;

  const ProductDetailScreen({
    super.key,
    required this.profile,
    required this.product,
    this.wholesalePrice,
  });

  @override
  ConsumerState<ProductDetailScreen> createState() =>
      _ProductDetailScreenState();
}

class _ProductDetailScreenState extends ConsumerState<ProductDetailScreen> {
  late int _qty;

  int get _minQty =>
      widget.profile.isApprovedDealer && widget.wholesalePrice != null
          ? widget.wholesalePrice!.minOrderQty
          : 1;

  int get _effectivePricePaise =>
      widget.profile.isApprovedDealer && widget.wholesalePrice != null
          ? widget.wholesalePrice!.wholesalePricePaise
          : widget.product.retailPricePaise;

  @override
  void initState() {
    super.initState();
    _qty = _minQty;
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final isDealer =
        widget.profile.isApprovedDealer && widget.wholesalePrice != null;
    final canAdd = p.active && p.availableStock >= _qty;

    return Scaffold(
      appBar: AppBar(
        title: Text(p.sku),
        actions: [
          IconButton(
            tooltip: 'View Cart',
            icon: const Icon(Icons.shopping_cart_outlined),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => CartScreen(profile: widget.profile),
                ),
              );
            },
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          GestureDetector(
            onTap: () => ImageLightboxDialog.show(
              context,
              imageUrl: p.imageUrl,
              title: p.name,
              caption: p.imageAlt,
            ),
            child: Stack(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: AspectRatio(
                    aspectRatio: 1.15,
                    child: Hero(
                      tag: 'product-img-${p.imageUrl}',
                      child: CachedNetworkImage(
                        imageUrl: p.imageUrl,
                        fit: BoxFit.cover,
                        placeholder: (_, _) => Container(
                          color: Colors.teal.shade50,
                          child: const Center(child: CircularProgressIndicator()),
                        ),
                        errorWidget: (_, _, _) => Container(
                          color: Colors.teal.shade50,
                          child: const Icon(
                            Icons.water_drop_rounded,
                            size: 72,
                            color: Colors.teal,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  right: 12,
                  bottom: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.zoom_in, color: Colors.white, size: 16),
                        SizedBox(width: 4),
                        Text(
                          'Tap to zoom',
                          style: TextStyle(color: Colors.white, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Chip(
                label: Text(p.category),
                visualDensity: VisualDensity.compact,
              ),
              const SizedBox(width: 8),
              Chip(
                label: Text(
                  p.availableStock > 0
                      ? 'In Stock (${p.availableStock})'
                      : 'Out of Stock',
                ),
                backgroundColor: p.availableStock > 0
                    ? Colors.teal.withValues(alpha: 0.12)
                    : Colors.red.withValues(alpha: 0.12),
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            p.name,
            style: Theme.of(context)
                .textTheme
                .headlineSmall
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                MoneyFormatter.formatPaise(_effectivePricePaise),
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w800,
                      color: Theme.of(context).colorScheme.primary,
                    ),
              ),
              if (isDealer) ...[
                const SizedBox(width: 10),
                Text(
                  MoneyFormatter.formatPaise(p.retailPricePaise),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        decoration: TextDecoration.lineThrough,
                        color: Colors.grey,
                      ),
                ),
                const SizedBox(width: 8),
                Text(
                  'Wholesale (Min $_minQty)',
                  style: TextStyle(
                    color: Colors.teal.shade700,
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),
          Text(p.description, style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 18),
          if (p.specifications.isNotEmpty) ...[
            Text(
              'Specifications',
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: p.specifications.entries
                      .map(
                        (e) => Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                e.key,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              const SizedBox(width: 12),
                              Flexible(
                                child: Text(e.value, textAlign: TextAlign.end),
                              ),
                            ],
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ),
          ],
          const SizedBox(height: 24),
          Row(
            children: [
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: Theme.of(context).dividerColor),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    IconButton(
                      onPressed: _qty > _minQty
                          ? () => setState(() => _qty--)
                          : null,
                      icon: const Icon(Icons.remove),
                    ),
                    Text(
                      '$_qty',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                    IconButton(
                      onPressed: _qty < p.availableStock
                          ? () => setState(() => _qty++)
                          : null,
                      icon: const Icon(Icons.add),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                  ),
                  onPressed: canAdd
                      ? () {
                          ref
                              .read(cartControllerProvider(widget.profile.uid)
                                  .notifier)
                              .addItem(
                                product: p,
                                unitPricePaise: _effectivePricePaise,
                                minOrderQty: _minQty,
                                qty: _qty,
                              );
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('Added $_qty × ${p.name} to cart'),
                              action: SnackBarAction(
                                label: 'View Cart',
                                onPressed: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) =>
                                          CartScreen(profile: widget.profile),
                                    ),
                                  );
                                },
                              ),
                            ),
                          );
                        }
                      : null,
                  icon: const Icon(Icons.add_shopping_cart),
                  label: Text(
                    canAdd
                        ? 'Add • ${MoneyFormatter.formatPaise(_effectivePricePaise * _qty)}'
                        : 'Unavailable',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
