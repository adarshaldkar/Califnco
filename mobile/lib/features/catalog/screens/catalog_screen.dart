import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../app/theme/theme_controller.dart';
import '../../../core/utils/money_formatter.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';
import '../../cart/screens/cart_screen.dart';
import '../../cart/state/cart_controller.dart';
import '../../orders/screens/orders_screen.dart';
import '../data/product_repository.dart';
import '../models/product.dart';
import '../models/wholesale_price.dart';
import '../state/catalog_controller.dart';
import 'product_detail_screen.dart';

class CatalogScreen extends ConsumerWidget {
  final UserProfile profile;

  const CatalogScreen({super.key, required this.profile});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final filteredAsync = ref.watch(filteredProductsProvider);
    final filter = ref.watch(catalogFilterProvider);
    final wholesaleMap = ref.watch(wholesalePricesProvider).valueOrNull ?? const {};
    final cartItems = ref.watch(cartControllerProvider(profile.uid));
    final themeMode = ref.watch(themeModeProvider);
    final isDark = themeMode == ThemeMode.dark ||
        (themeMode == ThemeMode.system &&
            Theme.of(context).brightness == Brightness.dark);

    final totalCartUnits = cartItems.fold<int>(0, (acc, i) => acc + i.qty);

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('AquaPure Commerce'),
            Text(
              profile.isApprovedDealer
                  ? 'Dealer Wholesale Portal • ${profile.businessName ?? profile.name}'
                  : 'Welcome, ${profile.name}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
            icon: Icon(isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
            onPressed: () =>
                ref.read(themeModeProvider.notifier).toggleDarkMode(!isDark),
          ),
          IconButton(
            tooltip: 'My Orders',
            icon: const Icon(Icons.receipt_long_outlined),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => OrdersScreen(uid: profile.uid),
                ),
              );
            },
          ),
          Stack(
            alignment: Alignment.center,
            children: [
              IconButton(
                tooltip: 'Cart',
                icon: const Icon(Icons.shopping_cart_outlined),
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => CartScreen(profile: profile),
                    ),
                  );
                },
              ),
              if (totalCartUnits > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      '$totalCartUnits',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authRepositoryProvider).signOut(),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    onChanged: (v) =>
                        ref.read(catalogFilterProvider.notifier).setSearch(v),
                    decoration: InputDecoration(
                      hintText: 'Search 55+ purifiers, pumps, filters...',
                      prefixIcon: const Icon(Icons.search),
                      isDense: true,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                PopupMenuButton<CatalogSortOrder>(
                  tooltip: 'Sort products',
                  icon: const Icon(Icons.sort_rounded),
                  initialValue: filter.sortOrder,
                  onSelected: (sort) =>
                      ref.read(catalogFilterProvider.notifier).setSort(sort),
                  itemBuilder: (_) => const [
                    PopupMenuItem(
                      value: CatalogSortOrder.featured,
                      child: Text('Featured (SKU)'),
                    ),
                    PopupMenuItem(
                      value: CatalogSortOrder.priceLowToHigh,
                      child: Text('Price: Low to High'),
                    ),
                    PopupMenuItem(
                      value: CatalogSortOrder.priceHighToLow,
                      child: Text('Price: High to Low'),
                    ),
                    PopupMenuItem(
                      value: CatalogSortOrder.nameAsc,
                      child: Text('Name (A-Z)'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: catalogCategories.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final cat = catalogCategories[index];
                final selected = filter.selectedCategory == cat;
                return ChoiceChip(
                  label: Text(cat),
                  selected: selected,
                  onSelected: (_) =>
                      ref.read(catalogFilterProvider.notifier).setCategory(cat),
                );
              },
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: filteredAsync.when(
              loading: () => const _CatalogSkeletonGrid(),
              error: (err, _) => Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text('Failed to load catalog: $err'),
                      const SizedBox(height: 12),
                      FilledButton.tonal(
                        onPressed: () => ref.invalidate(activeProductsProvider),
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                ),
              ),
              data: (products) {
                if (products.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('No matching products found.'),
                        const SizedBox(height: 8),
                        TextButton(
                          onPressed: () =>
                              ref.read(catalogFilterProvider.notifier).clearAll(),
                          child: const Text('Reset Filters'),
                        ),
                      ],
                    ),
                  );
                }

                return GridView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 0.68,
                  ),
                  itemCount: products.length,
                  itemBuilder: (context, index) {
                    final p = products[index];
                    final wholesale = wholesaleMap[p.sku];
                    return _CatalogGridCard(
                      profile: profile,
                      product: p,
                      wholesale: wholesale,
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _CatalogGridCard extends StatelessWidget {
  final UserProfile profile;
  final Product product;
  final WholesalePrice? wholesale;

  const _CatalogGridCard({
    required this.profile,
    required this.product,
    required this.wholesale,
  });

  @override
  Widget build(BuildContext context) {
    final isDealer = profile.isApprovedDealer && wholesale != null;
    final displayPaise =
        isDealer ? wholesale!.wholesalePricePaise : product.retailPricePaise;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () {
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => ProductDetailScreen(
                profile: profile,
                product: product,
                wholesalePrice: wholesale,
              ),
            ),
          );
        },
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AspectRatio(
              aspectRatio: 1.25,
              child: Hero(
                tag: 'product-img-${product.imageUrl}',
                child: CachedNetworkImage(
                  imageUrl: product.imageUrl,
                  fit: BoxFit.cover,
                  placeholder: (_, _) => Container(
                    color: Colors.teal.shade50,
                    child: const Center(
                      child: SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ),
                  ),
                  errorWidget: (_, _, _) => Container(
                    color: Colors.teal.shade50,
                    child: const Icon(
                      Icons.water_drop_rounded,
                      size: 36,
                      color: Colors.teal,
                    ),
                  ),
                ),
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product.category.toUpperCase(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: Theme.of(context).colorScheme.primary,
                            fontWeight: FontWeight.bold,
                          ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      product.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      MoneyFormatter.formatPaise(displayPaise),
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                    if (isDealer)
                      Text(
                        'Wholesale • Min ${wholesale!.minOrderQty}',
                        style: TextStyle(
                          fontSize: 11,
                          color: Colors.teal.shade700,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CatalogSkeletonGrid extends StatelessWidget {
  const _CatalogSkeletonGrid();

  @override
  Widget build(BuildContext context) {
    final baseColor = Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFF1E293B)
        : const Color(0xFFE2E8F0);

    return GridView.builder(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: 0.68,
      ),
      itemCount: 6,
      itemBuilder: (_, _) => Card(
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AspectRatio(
              aspectRatio: 1.25,
              child: Container(color: baseColor),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(height: 10, width: 70, color: baseColor),
                  const SizedBox(height: 8),
                  Container(height: 14, width: double.infinity, color: baseColor),
                  const SizedBox(height: 6),
                  Container(height: 14, width: 100, color: baseColor),
                  const SizedBox(height: 14),
                  Container(height: 16, width: 65, color: baseColor),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
