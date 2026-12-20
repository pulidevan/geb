import '../../domain/models/geb_models.dart';
import '../services/local_storage_service.dart';
import '../services/medusa_api_service.dart';

/// Single source of truth for GEB catalog, store policies, reviews, wishlist, and saved sizes.
class CatalogRepository {
  CatalogRepository({required this._api, required this._storage});

  final MedusaApiService _api;
  final LocalStorageService _storage;

  String? _regionId;
  StorePolicies _policies = const StorePolicies();
  List<GebProduct> _cachedProducts = const <GebProduct>[];

  StorePolicies get policies => _policies;
  String? get regionId => _regionId;
  List<GebProduct> get cachedProducts => _cachedProducts;

  Future<String> ensureRegionId() async {
    if (_regionId != null && _regionId!.isNotEmpty) return _regionId!;
    final result = await _api.fetchIndiaRegion();
    _regionId = result.regionId;
    _policies = result.policies;
    return _regionId!;
  }

  Future<List<GebProduct>> loadCatalog({bool forceRefresh = false}) async {
    if (_cachedProducts.isNotEmpty && !forceRefresh) {
      return _cachedProducts;
    }
    final regId = await ensureRegionId();
    final results = await Future.wait<Object>(<Future<Object>>[
      _api.fetchProducts(regId),
      _api.fetchReviewSummaries(),
    ]);
    final rawProducts = results[0] as List<GebProduct>;
    final summaries = results[1] as Map<String, ({int count, int stars})>;

    _cachedProducts = <GebProduct>[
      for (final p in rawProducts)
        if (summaries.containsKey(p.handle) && summaries[p.handle]!.count > 0)
          p.withReviewSummary(
            rating: summaries[p.handle]!.stars / summaries[p.handle]!.count,
            count: summaries[p.handle]!.count,
          )
        else
          p,
    ];
    return _cachedProducts;
  }

  GebProduct? findByHandle(String handle) {
    for (final p in _cachedProducts) {
      if (p.handle == handle) return p;
    }
    return null;
  }

  Future<List<GebProductReview>> loadReviews(String handle) {
    return _api.fetchProductReviews(handle);
  }

  Future<void> addReview({
    required String handle,
    required String authorName,
    required int rating,
    required String title,
    required String body,
    required String fitFeedback,
  }) async {
    final token = await _storage.getCustomerToken();
    await _api.submitProductReview(
      handle: handle,
      authorName: authorName,
      rating: rating,
      title: title,
      body: body,
      fitFeedback: fitFeedback,
      token: token,
    );
  }

  Future<void> subscribeRestock({
    required String handle,
    required String title,
    required String colour,
    required String size,
    required String phone,
  }) {
    return _api.subscribeBackInStock(
      productHandle: handle,
      productTitle: title,
      colour: colour,
      size: size,
      phone: phone,
    );
  }

  Future<Set<String>> loadWishlist() => _storage.getWishlist();

  Future<void> saveWishlist(Set<String> handles) =>
      _storage.setWishlist(handles);

  Future<Map<String, String>> loadSavedSizes() => _storage.getSavedSizes();

  Future<void> saveCategorySize(String category, String size) =>
      _storage.saveSizeForCategory(category, size);
}
