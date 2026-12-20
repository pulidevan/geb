import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../../account/view_models/account_view_model.dart';
import '../../home/view_models/catalog_view_model.dart';
import '../view_models/cart_view_model.dart';
import 'order_confirmation_view.dart';

class CheckoutView extends StatefulWidget {
  const CheckoutView({
    super.key,
    required this.cartViewModel,
    required this.catalogViewModel,
    required this.accountViewModel,
  });

  final CartViewModel cartViewModel;
  final CatalogViewModel catalogViewModel;
  final AccountViewModel accountViewModel;

  @override
  State<CheckoutView> createState() => _CheckoutViewState();
}

class _CheckoutViewState extends State<CheckoutView> {
  final TextEditingController _phoneCtrl = TextEditingController();
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _pinCtrl = TextEditingController();
  final TextEditingController _cityCtrl = TextEditingController();
  final TextEditingController _stateCtrl = TextEditingController();
  final TextEditingController _addrCtrl = TextEditingController();
  final TextEditingController _emailCtrl = TextEditingController();
  final TextEditingController _gstinCtrl = TextEditingController();

  String _paymentMethod = 'razorpay'; // 'razorpay' | 'cod'
  String? _formError;

  @override
  void initState() {
    super.initState();
    final prof = widget.accountViewModel.profile;
    if (prof != null) {
      final cleanPhone = prof.phone.replaceAll('+91', '').trim();
      if (cleanPhone.length == 10) _phoneCtrl.text = cleanPhone;
      final name = '${prof.firstName} ${prof.lastName}'.trim();
      if (name.isNotEmpty) _nameCtrl.text = name;
      if (prof.email.isNotEmpty && !prof.email.endsWith('@phone.geb.in')) {
        _emailCtrl.text = prof.email;
      }
    }
  }

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _nameCtrl.dispose();
    _pinCtrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _addrCtrl.dispose();
    _emailCtrl.dispose();
    _gstinCtrl.dispose();
    super.dispose();
  }

  void _onPinChanged(String value) {
    if (value.trim().length == 6) {
      final info = GebConfig.lookupPincode(value);
      if (info.serviceable) {
        _cityCtrl.text = info.city;
        _stateCtrl.text = info.state;
        setState(() {});
      }
    }
  }

  Future<void> _submitCheckout() async {
    setState(() => _formError = null);
    final phone = _phoneCtrl.text.replaceAll(RegExp(r'\D'), '');
    if (!RegExp(r'^[6-9][0-9]{9}$').hasMatch(phone)) {
      setState(
        () => _formError = 'Enter a valid 10-digit Indian mobile number.',
      );
      return;
    }
    if (_nameCtrl.text.trim().isEmpty ||
        _addrCtrl.text.trim().isEmpty ||
        _cityCtrl.text.trim().isEmpty ||
        _stateCtrl.text.trim().isEmpty ||
        _pinCtrl.text.trim().length != 6) {
      setState(
        () =>
            _formError = 'Complete your name, 6-digit PIN, city, and address.',
      );
      return;
    }

    final prep = await widget.cartViewModel.prepareCheckout(
      fullName: _nameCtrl.text.trim(),
      phone10: phone,
      address1: _addrCtrl.text.trim(),
      city: _cityCtrl.text.trim(),
      state: _stateCtrl.text.trim(),
      pincode: _pinCtrl.text.trim(),
      email: _emailCtrl.text.trim(),
      gstin: _gstinCtrl.text.trim(),
      paymentMethod: _paymentMethod,
    );

    if (!mounted || prep == null) return;

    if (_paymentMethod == 'razorpay') {
      final approved = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          backgroundColor: GebColors.surface,
          title: Text('RAZORPAY UPI / CARD', style: GebTypography.display(19)),
          content: Text(
            'Pay ${GebConfig.formatInr(prep.totalInr)} securely via Razorpay (${prep.razorpayOrderId.isEmpty ? 'Instant UPI' : prep.razorpayOrderId}).',
            style: GebTypography.body(13.5),
          ),
          actions: <Widget>[
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: GebColors.ink,
                foregroundColor: GebColors.ground,
              ),
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Approve UPI Payment'),
            ),
          ],
        ),
      );
      if (approved != true || !mounted) return;

      final order = await widget.cartViewModel.completeRazorpayCheckout(
        cartId: prep.cartId,
        sessionId: prep.sessionId,
        razorpayOrderId: prep.razorpayOrderId,
      );
      if (!mounted || order == null) return;
      await _goToConfirmation(order);
    } else {
      final devOtp = await widget.cartViewModel.sendCodOtp(prep.phoneE164);
      if (!mounted) return;
      final otpCode = await showDialog<String>(
        context: context,
        builder: (ctx) => _CodOtpDialog(
          phoneE164: prep.phoneE164,
          totalInr: prep.totalInr,
          devOtp: devOtp,
        ),
      );
      if (otpCode == null || otpCode.isEmpty || !mounted) return;

      final order = await widget.cartViewModel.completeCodCheckout(
        cartId: prep.cartId,
        phoneE164: prep.phoneE164,
        otpCode: otpCode,
      );
      if (!mounted || order == null) return;
      await widget.accountViewModel.initialize();
      if (!mounted) return;
      await _goToConfirmation(order);
    }
  }

  Future<void> _goToConfirmation(GebOrderSummary order) async {
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => OrderConfirmationView(order: order),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final policies = widget.catalogViewModel.policies;

    return Scaffold(
      appBar: AppBar(
        title: Text('ONE-PAGE CHECKOUT', style: GebTypography.display(20)),
      ),
      body: ListenableBuilder(
        listenable: widget.cartViewModel,
        builder: (context, _) {
          final vm = widget.cartViewModel;
          final cart = vm.cart;
          final baseSubtotal =
              (cart?.itemSubtotal ?? 0) - (cart?.discountTotal ?? 0);
          final delivery = baseSubtotal >= policies.freeShippingThreshold
              ? 0
              : policies.shippingRate;
          final codFee = _paymentMethod == 'cod' ? policies.codFee : 0;
          final payable = baseSubtotal + delivery + codFee;

          return ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              Text(
                '1. CONTACT & DELIVERY ADDRESS',
                style: GebTypography.label(),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                maxLength: 10,
                decoration: const InputDecoration(
                  counterText: '',
                  labelText: '10-digit Indian mobile (+91)',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _nameCtrl,
                decoration: const InputDecoration(labelText: 'Full name'),
              ),
              const SizedBox(height: 10),
              Row(
                children: <Widget>[
                  Expanded(
                    child: TextField(
                      controller: _pinCtrl,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      onChanged: _onPinChanged,
                      decoration: const InputDecoration(
                        counterText: '',
                        labelText: 'PIN code',
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: _cityCtrl,
                      decoration: const InputDecoration(
                        labelText: 'City / Town',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _stateCtrl,
                decoration: const InputDecoration(labelText: 'State'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _addrCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Flat, house no., street, area',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _gstinCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                  labelText: 'B2B GSTIN (optional, for tax credit invoice)',
                ),
              ),

              const SizedBox(height: 22),
              Text('2. PAYMENT METHOD', style: GebTypography.label()),
              const SizedBox(height: 10),
              _PaymentMethodTile(
                title: 'UPI, Cards & Netbanking (Razorpay)',
                subtitle: 'GPay, PhonePe, Paytm, RuPay, Visa · ₹0 extra fee',
                selected: _paymentMethod == 'razorpay',
                onTap: () => setState(() => _paymentMethod = 'razorpay'),
              ),
              const SizedBox(height: 8),
              _PaymentMethodTile(
                title: 'Cash on Delivery (+₹${policies.codFee})',
                subtitle: 'Confirmed instantly via 6-digit phone OTP',
                selected: _paymentMethod == 'cod',
                onTap: () => setState(() => _paymentMethod = 'cod'),
              ),

              if (_formError != null || vm.error != null) ...<Widget>[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: GebColors.warningBg,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    _formError ?? vm.error!,
                    style: GebTypography.body(
                      12.5,
                      weight: FontWeight.w700,
                      color: GebColors.warningText,
                    ),
                  ),
                ),
              ],

              const SizedBox(height: 18),
              GebPrimaryButton(
                label:
                    'Place order · ${GebConfig.formatInr(payable > 0 ? payable : 0)}',
                isLoading: vm.isBusy,
                onPressed: _submitCheckout,
              ),
            ],
          );
        },
      ),
    );
  }
}

class _PaymentMethodTile extends StatelessWidget {
  const _PaymentMethodTile({
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: selected ? GebColors.ground : GebColors.surface,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: selected ? GebColors.ink : GebColors.line,
            width: selected ? 2 : 1,
          ),
        ),
        child: Row(
          children: <Widget>[
            Icon(
              selected
                  ? Icons.radio_button_checked
                  : Icons.radio_button_unchecked,
              color: GebColors.ink,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    title,
                    style: GebTypography.body(13.5, weight: FontWeight.w700),
                  ),
                  Text(
                    subtitle,
                    style: GebTypography.body(12, color: GebColors.muted),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CodOtpDialog extends StatefulWidget {
  const _CodOtpDialog({
    required this.phoneE164,
    required this.totalInr,
    this.devOtp,
  });

  final String phoneE164;
  final int totalInr;
  final String? devOtp;

  @override
  State<_CodOtpDialog> createState() => _CodOtpDialogState();
}

class _CodOtpDialogState extends State<_CodOtpDialog> {
  late final TextEditingController _otpCtrl;

  @override
  void initState() {
    super.initState();
    _otpCtrl = TextEditingController(text: widget.devOtp ?? '');
  }

  @override
  void dispose() {
    _otpCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: GebColors.surface,
      title: Text('CONFIRM COD VIA OTP', style: GebTypography.display(18)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            'Enter the 6-digit OTP sent to ${widget.phoneE164} to lock in your ${GebConfig.formatInr(widget.totalInr)} Cash on Delivery order.',
            style: GebTypography.body(13),
          ),
          if (widget.devOtp != null) ...<Widget>[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: GebColors.signalRing,
                borderRadius: BorderRadius.circular(4),
              ),
              child: Text(
                'Sandbox OTP: ${widget.devOtp}',
                style: GebTypography.body(12, weight: FontWeight.w700),
              ),
            ),
          ],
          const SizedBox(height: 10),
          TextField(
            controller: _otpCtrl,
            keyboardType: TextInputType.number,
            maxLength: 6,
            decoration: const InputDecoration(
              counterText: '',
              hintText: '6-digit OTP',
            ),
          ),
        ],
      ),
      actions: <Widget>[
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: GebColors.ink,
            foregroundColor: GebColors.ground,
          ),
          onPressed: () => Navigator.of(context).pop(_otpCtrl.text.trim()),
          child: const Text('Verify & Place Order'),
        ),
      ],
    );
  }
}
