import '../../domain/models/geb_models.dart';
import '../services/local_storage_service.dart';
import '../services/medusa_api_service.dart';

/// Repository for Phone OTP sign-in, loyalty wallet, self-serve returns/exchanges, tickets, and guest tracking.
class AccountRepository {
  AccountRepository({required this._api, required this._storage});

  final MedusaApiService _api;
  final LocalStorageService _storage;

  Future<({String phone, bool testMode, String? devOtp})> sendLoginOtp(
    String phone,
  ) {
    return _api.sendPhoneOtp(phone: phone, purpose: 'login');
  }

  Future<GebCustomerProfile> verifyLoginOtp({
    required String phone,
    required String code,
  }) async {
    final cartId = await _storage.getCartId();
    final token = await _api.verifyPhoneOtp(
      phone: phone,
      code: code,
      cartId: cartId,
    );
    await _storage.setCustomerToken(token);
    final profile = await _api.fetchCurrentCustomer(token);
    if (profile == null) {
      throw const ApiException('Signed in, but could not load profile.');
    }
    return profile;
  }

  Future<void> signOut() => _storage.setCustomerToken(null);

  Future<
    ({
      GebCustomerProfile profile,
      List<GebOrderSummary> orders,
      int loyaltyBalance,
      List<GebReturnItem> returns,
      List<GebSupportTicket> tickets,
    })?
  >
  loadAuthenticatedDashboard() async {
    final token = await _storage.getCustomerToken();
    if (token == null || token.isEmpty) return null;
    final profile = await _api.fetchCurrentCustomer(token);
    if (profile == null) {
      await _storage.setCustomerToken(null);
      return null;
    }
    final results = await Future.wait<Object>(<Future<Object>>[
      _api.fetchCustomerOrders(token),
      _api.fetchCustomerHub(token),
    ]);
    final orders = results[0] as List<GebOrderSummary>;
    final hub =
        results[1]
            as ({
              int loyaltyBalance,
              List<GebReturnItem> returns,
              List<GebSupportTicket> tickets,
            });
    return (
      profile: profile,
      orders: orders,
      loyaltyBalance: hub.loyaltyBalance,
      returns: hub.returns,
      tickets: hub.tickets,
    );
  }

  Future<GebReturnItem> bookReturnOrExchange({
    required String orderId,
    required String kind,
    required String reason,
    String? exchangeSize,
  }) async {
    final token = await _storage.getCustomerToken();
    if (token == null || token.isEmpty) {
      throw const ApiException('Sign in first to book a return or exchange.');
    }
    return _api.requestReturnOrExchange(
      token: token,
      orderId: orderId,
      kind: kind,
      reason: reason,
      exchangeSize: exchangeSize,
    );
  }

  Future<GebSupportTicket> submitSupportTicket({
    required String subject,
    required String category,
    required String message,
  }) async {
    final token = await _storage.getCustomerToken();
    if (token == null || token.isEmpty) {
      throw const ApiException('Sign in first to raise a support ticket.');
    }
    return _api.createSupportTicket(
      token: token,
      subject: subject,
      category: category,
      message: message,
    );
  }

  Future<GebOrderSummary> trackOrder({
    required String orderRef,
    required String phone,
  }) {
    return _api.trackGuestOrder(orderRef: orderRef, phone: phone);
  }
}
