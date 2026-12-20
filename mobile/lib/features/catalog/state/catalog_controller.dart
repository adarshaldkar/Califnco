import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/product_repository.dart';
import '../models/product.dart';

enum CatalogSortOrder { featured, priceLowToHigh, priceHighToLow, nameAsc }

class CatalogFilterState {
  final String searchQuery;
  final String selectedCategory;
  final CatalogSortOrder sortOrder;

  const CatalogFilterState({
    this.searchQuery = '',
    this.selectedCategory = 'All',
    this.sortOrder = CatalogSortOrder.featured,
  });

  CatalogFilterState copyWith({
    String? searchQuery,
    String? selectedCategory,
    CatalogSortOrder? sortOrder,
  }) {
    return CatalogFilterState(
      searchQuery: searchQuery ?? this.searchQuery,
      selectedCategory: selectedCategory ?? this.selectedCategory,
      sortOrder: sortOrder ?? this.sortOrder,
    );
  }
}

class CatalogFilterController extends StateNotifier<CatalogFilterState> {
  CatalogFilterController() : super(const CatalogFilterState());

  void setSearch(String query) {
    state = state.copyWith(searchQuery: query);
  }

  void setCategory(String category) {
    state = state.copyWith(selectedCategory: category);
  }

  void setSort(CatalogSortOrder sortOrder) {
    state = state.copyWith(sortOrder: sortOrder);
  }

  void clearAll() {
    state = const CatalogFilterState();
  }
}

final catalogFilterProvider =
    StateNotifierProvider<CatalogFilterController, CatalogFilterState>((ref) {
  return CatalogFilterController();
});

const List<String> catalogCategories = [
  'All',
  'Water purifiers',
  'Water dispensers',
  'Pumps',
  'Filters',
  'Spares',
];

List<Product> applyCatalogFilters({
  required List<Product> products,
  required CatalogFilterState filter,
}) {
  final q = filter.searchQuery.trim().toLowerCase();
  final filtered = products.where((p) {
    final matchesCat =
        filter.selectedCategory == 'All' || p.category == filter.selectedCategory;
    if (!matchesCat) return false;
    if (q.isEmpty) return true;
    return p.name.toLowerCase().contains(q) ||
        p.sku.toLowerCase().contains(q) ||
        p.description.toLowerCase().contains(q);
  }).toList();

  switch (filter.sortOrder) {
    case CatalogSortOrder.featured:
      filtered.sort((a, b) => a.sku.compareTo(b.sku));
      break;
    case CatalogSortOrder.priceLowToHigh:
      filtered.sort((a, b) => a.retailPricePaise.compareTo(b.retailPricePaise));
      break;
    case CatalogSortOrder.priceHighToLow:
      filtered.sort((a, b) => b.retailPricePaise.compareTo(a.retailPricePaise));
      break;
    case CatalogSortOrder.nameAsc:
      filtered.sort((a, b) => a.name.compareTo(b.name));
      break;
  }
  return filtered;
}

final filteredProductsProvider = Provider<AsyncValue<List<Product>>>((ref) {
  final productsAsync = ref.watch(activeProductsProvider);
  final filter = ref.watch(catalogFilterProvider);
  return productsAsync.whenData(
    (products) => applyCatalogFilters(products: products, filter: filter),
  );
});
