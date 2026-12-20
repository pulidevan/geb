import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

/// Persists cart ID, customer bearer token, local wishlist, and saved sizes per category.
class LocalStorageService {
  static const String _cartIdKey = 'geb_cart_id_v1';
  static const String _tokenKey = 'geb_customer_jwt_v1';
  static const String _wishlistKey = 'geb_wishlist_v1';
  static const String _savedSizesKey = 'geb_saved_sizes_v1';

  Future<String?> getCartId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_cartIdKey);
  }

  Future<void> setCartId(String? id) async {
    final prefs = await SharedPreferences.getInstance();
    if (id == null || id.isEmpty) {
      await prefs.remove(_cartIdKey);
    } else {
      await prefs.setString(_cartIdKey, id);
    }
  }

  Future<String?> getCustomerToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  Future<void> setCustomerToken(String? token) async {
    final prefs = await SharedPreferences.getInstance();
    if (token == null || token.isEmpty) {
      await prefs.remove(_tokenKey);
    } else {
      await prefs.setString(_tokenKey, token);
    }
  }

  Future<Set<String>> getWishlist() async {
    final prefs = await SharedPreferences.getInstance();
    final list = prefs.getStringList(_wishlistKey) ?? const <String>[];
    return list.toSet();
  }

  Future<void> setWishlist(Set<String> handles) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(_wishlistKey, handles.toList());
  }

  Future<Map<String, String>> getSavedSizes() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_savedSizesKey);
    if (raw == null || raw.isEmpty) return <String, String>{};
    try {
      final decoded = jsonDecode(raw) as Map<Object?, Object?>;
      return <String, String>{
        for (final entry in decoded.entries)
          if (entry.key is String && entry.value is String)
            entry.key as String: entry.value as String,
      };
    } catch (_) {
      return <String, String>{};
    }
  }

  Future<void> saveSizeForCategory(String category, String size) async {
    final current = await getSavedSizes();
    current[category] = size;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_savedSizesKey, jsonEncode(current));
  }
}
