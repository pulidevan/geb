import 'package:flutter/foundation.dart';

import '../../../../data/repositories/catalog_repository.dart';
import '../../../../domain/models/geb_models.dart';

class CatalogViewModel extends ChangeNotifier {
  CatalogViewModel({required this._repository});

  final CatalogRepository _repository;

  List<GebProduct> _products = const <GebProduct>[];
  Set<String> _wishlist = <String>{};
  Map<String, String> _savedSizes = <String, String>{};
  bool _isLoading = false;
  String? _error;

  String _searchQuery = '';
  String _selectedCategory = 'all';
  String _selectedFit = 'all';

  List<GebProduct> get products => _products;
  Set<String> get wishlist => _wishlist;
  Map<String, String> get savedSizes => _savedSizes;
  bool get isLoading => _isLoading;
  String? get error => _error;
  StorePolicies get policies => _repository.policies;

  String get searchQuery => _searchQuery;
  String get selectedCategory => _selectedCategory;
  String get selectedFit => _selectedFit;

  List<GebCategoryRef> get categories {
    final seen = <String>{};
    final out = <GebCategoryRef>[];
    for (final p in _products) {
      final cat = p.category;
      if (cat != null && seen.add(cat.handle)) {
        out.add(cat);
      }
    }
    return out;
  }

  List<GebProduct> inCollection(String handle) {
    return _products
        .where((p) => p.collections.contains(handle))
        .toList(growable: false);
  }

  List<GebProduct> get filteredProducts {
    final q = _searchQuery.trim().toLowerCase();
    return _products
        .where((p) {
          if (_selectedCategory != 'all' &&
              p.category?.handle != _selectedCategory) {
            return false;
          }
          if (_selectedFit != 'all' &&
              p.fit.toLowerCase() != _selectedFit.toLowerCase()) {
            return false;
          }
          if (q.isNotEmpty) {
            final hay =
                '${p.title} ${p.description} ${p.fabric} ${p.fit} ${p.category?.name ?? ''}'
                    .toLowerCase();
            if (!hay.contains(q)) return false;
          }
          return true;
        })
        .toList(growable: false);
  }

  GebProduct? findByHandle(String handle) => _repository.findByHandle(handle);

  bool isWishlisted(String handle) => _wishlist.contains(handle);

  Future<void> initialize({bool forceRefresh = false}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final results = await Future.wait<Object>(<Future<Object>>[
        _repository.loadCatalog(forceRefresh: forceRefresh),
        _repository.loadWishlist(),
        _repository.loadSavedSizes(),
      ]);
      _products = results[0] as List<GebProduct>;
      _wishlist = results[1] as Set<String>;
      _savedSizes = results[2] as Map<String, String>;
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  void setSearchQuery(String query) {
    _searchQuery = query;
    notifyListeners();
  }

  void setSelectedCategory(String categoryHandle) {
    _selectedCategory = categoryHandle;
    notifyListeners();
  }

  void setSelectedFit(String fit) {
    _selectedFit = fit;
    notifyListeners();
  }

  void clearFilters() {
    _searchQuery = '';
    _selectedCategory = 'all';
    _selectedFit = 'all';
    notifyListeners();
  }

  Future<void> toggleWishlist(String handle) async {
    final next = <String>{..._wishlist};
    if (!next.remove(handle)) {
      next.add(handle);
    }
    _wishlist = next;
    notifyListeners();
    await _repository.saveWishlist(next);
  }

  Future<void> rememberSize(String categoryHandle, String size) async {
    _savedSizes = <String, String>{..._savedSizes, categoryHandle: size};
    notifyListeners();
    await _repository.saveCategorySize(categoryHandle, size);
  }

  Future<List<GebProductReview>> fetchReviews(String handle) {
    return _repository.loadReviews(handle);
  }

  Future<void> submitReview({
    required String handle,
    required String authorName,
    required int rating,
    required String title,
    required String body,
    required String fitFeedback,
  }) async {
    await _repository.addReview(
      handle: handle,
      authorName: authorName,
      rating: rating,
      title: title,
      body: body,
      fitFeedback: fitFeedback,
    );
  }

  Future<void> subscribeBackInStock({
    required String handle,
    required String title,
    required String colour,
    required String size,
    required String phone,
  }) {
    return _repository.subscribeRestock(
      handle: handle,
      title: title,
      colour: colour,
      size: size,
      phone: phone,
    );
  }
}
