import 'package:flutter/foundation.dart';

import '../../../../data/repositories/account_repository.dart';
import '../../../../domain/models/geb_models.dart';

class AccountViewModel extends ChangeNotifier {
  AccountViewModel({required this._repository});

  final AccountRepository _repository;

  GebCustomerProfile? _profile;
  List<GebOrderSummary> _orders = const <GebOrderSummary>[];
  List<GebReturnItem> _returns = const <GebReturnItem>[];
  List<GebSupportTicket> _tickets = const <GebSupportTicket>[];
  int _loyaltyBalance = 0;

  bool _isBusy = false;
  String? _error;
  String? _pendingOtpPhone;
  String? _devOtp;
  GebOrderSummary? _trackedOrder;

  GebCustomerProfile? get profile => _profile;
  List<GebOrderSummary> get orders => _orders;
  List<GebReturnItem> get returns => _returns;
  List<GebSupportTicket> get tickets => _tickets;
  int get loyaltyBalance => _loyaltyBalance;
  bool get isSignedIn => _profile != null;
  bool get isBusy => _isBusy;
  String? get error => _error;
  String? get pendingOtpPhone => _pendingOtpPhone;
  String? get devOtp => _devOtp;
  GebOrderSummary? get trackedOrder => _trackedOrder;

  Future<void> initialize() async {
    _isBusy = true;
    notifyListeners();
    try {
      final dash = await _repository.loadAuthenticatedDashboard();
      if (dash != null) {
        _profile = dash.profile;
        _orders = dash.orders;
        _loyaltyBalance = dash.loyaltyBalance;
        _returns = dash.returns;
        _tickets = dash.tickets;
      }
    } catch (_) {
      // Remain signed out
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<bool> sendOtp(String phone10) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      final res = await _repository.sendLoginOtp('+91$phone10');
      _pendingOtpPhone = res.phone;
      _devOtp = res.devOtp;
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<bool> verifyOtp(String code) async {
    final phone = _pendingOtpPhone;
    if (phone == null) return false;
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      await _repository.verifyLoginOtp(phone: phone, code: code);
      _pendingOtpPhone = null;
      _devOtp = null;
      await initialize();
      return true;
    } catch (e) {
      _error = e.toString();
      _isBusy = false;
      notifyListeners();
      return false;
    }
  }

  void resetOtpFlow() {
    _pendingOtpPhone = null;
    _devOtp = null;
    _error = null;
    notifyListeners();
  }

  Future<void> signOut() async {
    await _repository.signOut();
    _profile = null;
    _orders = const <GebOrderSummary>[];
    _returns = const <GebReturnItem>[];
    _tickets = const <GebSupportTicket>[];
    _loyaltyBalance = 0;
    notifyListeners();
  }

  Future<GebReturnItem?> requestExchangeOrReturn({
    required String orderId,
    required String kind,
    required String reason,
    String? exchangeSize,
  }) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      final created = await _repository.bookReturnOrExchange(
        orderId: orderId,
        kind: kind,
        reason: reason,
        exchangeSize: exchangeSize,
      );
      _returns = <GebReturnItem>[created, ..._returns];
      return created;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<bool> createTicket({
    required String subject,
    required String category,
    required String message,
  }) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      final created = await _repository.submitSupportTicket(
        subject: subject,
        category: category,
        message: message,
      );
      _tickets = <GebSupportTicket>[created, ..._tickets];
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> trackOrder(String orderRef, String phone10) async {
    _isBusy = true;
    _error = null;
    _trackedOrder = null;
    notifyListeners();
    try {
      _trackedOrder = await _repository.trackOrder(
        orderRef: orderRef,
        phone: phone10,
      );
    } catch (e) {
      _error = e.toString();
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }
}
