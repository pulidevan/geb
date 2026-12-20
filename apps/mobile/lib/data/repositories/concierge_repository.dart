import '../../domain/models/geb_models.dart';
import '../services/local_storage_service.dart';
import '../services/medusa_api_service.dart';

/// Repository wrapping the Claude Sonnet 5.5 OpenRouter AI Stylist & Support Concierge.
class ConciergeRepository {
  ConciergeRepository({required this._api, required this._storage});

  final MedusaApiService _api;
  final LocalStorageService _storage;

  Future<
    ({
      String reply,
      List<ConciergeProductPick> picks,
      List<String> followUps,
      String model,
      String mode,
    })
  >
  sendConversation({
    required List<ConciergeTurn> messages,
    String? productHandle,
    String? selectedColour,
    String? selectedSize,
  }) async {
    final token = await _storage.getCustomerToken();
    return _api.askConcierge(
      messages: messages,
      productHandle: productHandle,
      selectedColour: selectedColour,
      selectedSize: selectedSize,
      token: token,
    );
  }
}
