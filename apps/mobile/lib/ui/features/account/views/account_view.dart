import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../view_models/account_view_model.dart';

class AccountView extends StatefulWidget {
  const AccountView({super.key, required this.viewModel});

  final AccountViewModel viewModel;

  @override
  State<AccountView> createState() => _AccountViewState();
}

class _AccountViewState extends State<AccountView> {
  final TextEditingController _phoneCtrl = TextEditingController();
  final TextEditingController _otpCtrl = TextEditingController();
  final TextEditingController _trackOrderCtrl = TextEditingController();
  final TextEditingController _trackPhoneCtrl = TextEditingController();

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _otpCtrl.dispose();
    _trackOrderCtrl.dispose();
    _trackPhoneCtrl.dispose();
    super.dispose();
  }

  void _openReturnDialog(GebOrderSummary order) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: GebColors.ground,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
      ),
      builder: (_) =>
          _BookReturnSheet(order: order, viewModel: widget.viewModel),
    );
  }

  void _openSupportSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: GebColors.ground,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
      ),
      builder: (_) => _SupportTicketSheet(viewModel: widget.viewModel),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final vm = widget.viewModel;

        if (!vm.isSignedIn) {
          return ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              // Phone OTP Sign-In Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: GebColors.ink,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      'SIGN IN WITH YOUR PHONE',
                      style: GebTypography.display(
                        24,
                        color: GebColors.darkText,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'No passwords. Instant 6-digit OTP for loyalty points, 7-day size exchanges, and live Shiprocket AWB tracking.',
                      style: GebTypography.body(
                        13,
                        color: GebColors.darkTextMuted,
                      ),
                    ),
                    const SizedBox(height: 14),
                    if (vm.pendingOtpPhone == null) ...<Widget>[
                      TextField(
                        key: const Key('account_phone_input'),
                        controller: _phoneCtrl,
                        keyboardType: TextInputType.phone,
                        maxLength: 10,
                        decoration: const InputDecoration(
                          counterText: '',
                          hintText: '10-digit Indian mobile',
                        ),
                      ),
                      const SizedBox(height: 10),
                      GebPrimaryButton(
                        key: const Key('account_send_otp_btn'),
                        label: 'Get 6-digit OTP',
                        isAccent: true,
                        isLoading: vm.isBusy,
                        onPressed: () async {
                          final digits = _phoneCtrl.text.replaceAll(
                            RegExp(r'\D'),
                            '',
                          );
                          if (digits.length != 10) return;
                          final ok = await vm.sendOtp(digits);
                          if (ok && vm.devOtp != null) {
                            _otpCtrl.text = vm.devOtp!;
                          }
                        },
                      ),
                    ] else ...<Widget>[
                      if (vm.devOtp != null)
                        Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: GebColors.signal,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            'Sandbox OTP: ${vm.devOtp}',
                            style: GebTypography.body(
                              12.5,
                              weight: FontWeight.w800,
                            ),
                          ),
                        ),
                      TextField(
                        key: const Key('account_otp_input'),
                        controller: _otpCtrl,
                        keyboardType: TextInputType.number,
                        maxLength: 6,
                        decoration: const InputDecoration(
                          counterText: '',
                          hintText: 'Enter 6-digit OTP',
                        ),
                      ),
                      const SizedBox(height: 10),
                      GebPrimaryButton(
                        key: const Key('account_verify_otp_btn'),
                        label: 'Verify & Sign In',
                        isAccent: true,
                        isLoading: vm.isBusy,
                        onPressed: () => vm.verifyOtp(_otpCtrl.text.trim()),
                      ),
                      TextButton(
                        onPressed: vm.resetOtpFlow,
                        child: Text(
                          'Change phone number',
                          style: GebTypography.body(
                            12.5,
                            color: GebColors.darkTextMuted,
                          ),
                        ),
                      ),
                    ],
                    if (vm.error != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(
                          vm.error!,
                          style: GebTypography.body(
                            12.5,
                            weight: FontWeight.w700,
                            color: GebColors.signal,
                          ),
                        ),
                      ),
                  ],
                ),
              ),

              const SizedBox(height: 24),

              // Guest Order Tracking
              Text('GUEST ORDER TRACKING', style: GebTypography.display(20)),
              const SizedBox(height: 8),
              TextField(
                controller: _trackOrderCtrl,
                decoration: const InputDecoration(
                  labelText: 'Order number (e.g. GEB-1001)',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _trackPhoneCtrl,
                keyboardType: TextInputType.phone,
                maxLength: 10,
                decoration: const InputDecoration(
                  counterText: '',
                  labelText: '10-digit mobile used at checkout',
                ),
              ),
              const SizedBox(height: 10),
              GebSecondaryButton(
                label: 'Track shipment',
                icon: Icons.local_shipping_outlined,
                onPressed: vm.isBusy
                    ? null
                    : () => vm.trackOrder(
                        _trackOrderCtrl.text,
                        _trackPhoneCtrl.text,
                      ),
              ),
              if (vm.trackedOrder != null) ...<Widget>[
                const SizedBox(height: 14),
                _OrderCard(order: vm.trackedOrder!),
              ],
            ],
          );
        }

        final profile = vm.profile!;
        return RefreshIndicator(
          color: GebColors.ink,
          onRefresh: vm.initialize,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              // Profile + Loyalty Wallet Header
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: GebColors.ink,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: <Widget>[
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(
                                'MY GEB ACCOUNT',
                                style: GebTypography.eyebrow(
                                  color: GebColors.darkTextMuted,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                profile.displayName,
                                style: GebTypography.display(
                                  22,
                                  color: GebColors.darkText,
                                ),
                              ),
                              Text(
                                profile.phone,
                                style: GebTypography.body(
                                  12.5,
                                  color: GebColors.darkTextMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: GebColors.darkText,
                            side: const BorderSide(
                              color: GebColors.darkLineStrong,
                            ),
                          ),
                          onPressed: vm.signOut,
                          child: const Text('Sign out'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: GebColors.darkSurface,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: GebColors.darkLineStrong),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: <Widget>[
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(
                                'GEB LOYALTY WALLET',
                                style: GebTypography.eyebrow(
                                  color: GebColors.darkTextMuted,
                                ),
                              ),
                              Text(
                                '${vm.loyaltyBalance} pts (${GebConfig.formatInr(vm.loyaltyBalance)} credit)',
                                style: GebTypography.body(
                                  15,
                                  weight: FontWeight.w800,
                                  color: GebColors.signal,
                                ),
                              ),
                            ],
                          ),
                          Text(
                            '5 pts / ₹100',
                            style: GebTypography.body(
                              12,
                              color: GebColors.darkTextMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),
              Text(
                'ORDERS (${vm.orders.length})',
                style: GebTypography.display(20),
              ),
              const SizedBox(height: 8),
              if (vm.orders.isEmpty)
                Text(
                  'No orders placed yet. Drop 12 is waiting.',
                  style: GebTypography.body(13.5, color: GebColors.muted),
                )
              else
                for (final order in vm.orders)
                  _OrderCard(
                    order: order,
                    onBookReturn: () => _openReturnDialog(order),
                  ),

              if (vm.returns.isNotEmpty) ...<Widget>[
                const SizedBox(height: 18),
                Text(
                  'RETURNS & EXCHANGES (${vm.returns.length})',
                  style: GebTypography.display(20),
                ),
                const SizedBox(height: 8),
                for (final ret in vm.returns)
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: GebColors.surface,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: GebColors.linePanel),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          '${ret.orderNumber} · ${ret.kind.toUpperCase()}${ret.exchangeSize != null ? ' (Size ${ret.exchangeSize})' : ''}',
                          style: GebTypography.body(
                            13.5,
                            weight: FontWeight.w700,
                          ),
                        ),
                        if (ret.reverseAwb != null)
                          Text(
                            'Reverse pickup AWB: ${ret.reverseAwb} · ${ret.status}',
                            style: GebTypography.body(
                              12.5,
                              weight: FontWeight.w700,
                              color: GebColors.infoText,
                            ),
                          ),
                      ],
                    ),
                  ),
              ],

              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: <Widget>[
                  Text(
                    'SUPPORT TICKETS (${vm.tickets.length})',
                    style: GebTypography.display(20),
                  ),
                  TextButton.icon(
                    onPressed: _openSupportSheet,
                    icon: const Icon(Icons.add, size: 16),
                    label: const Text('New ticket'),
                  ),
                ],
              ),
              for (final t in vm.tickets)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: GebColors.surface,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: GebColors.linePanel),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        '${t.subject} (${t.status.toUpperCase()})',
                        style: GebTypography.body(
                          13.5,
                          weight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        t.message,
                        style: GebTypography.body(12.5, color: GebColors.muted),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, this.onBookReturn});

  final GebOrderSummary order;
  final VoidCallback? onBookReturn;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: GebColors.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: GebColors.linePanel),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Text(order.orderNumber, style: GebTypography.display(17)),
              Text(
                GebConfig.formatInr(order.total),
                style: GebTypography.body(14.5, weight: FontWeight.w800),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${order.status.toUpperCase()} · ETA ${order.estimatedDelivery}${order.awb != null ? ' · AWB ${order.awb}' : ''}',
            style: GebTypography.body(12, color: GebColors.muted),
          ),
          const SizedBox(height: 6),
          for (final it in order.items)
            Text(
              '• ${it.title} (${it.colour} · ${it.size}) × ${it.quantity}',
              style: GebTypography.body(13),
            ),
          if (onBookReturn != null) ...<Widget>[
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerRight,
              child: OutlinedButton(
                onPressed: onBookReturn,
                child: const Text('7-Day Exchange / Return'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _BookReturnSheet extends StatefulWidget {
  const _BookReturnSheet({required this.order, required this.viewModel});

  final GebOrderSummary order;
  final AccountViewModel viewModel;

  @override
  State<_BookReturnSheet> createState() => _BookReturnSheetState();
}

class _BookReturnSheetState extends State<_BookReturnSheet> {
  String _kind = 'exchange';
  String _exchangeSize = 'L';
  String _reason = 'Size runs big / small';

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            'EXCHANGE OR RETURN (${widget.order.orderNumber})',
            style: GebTypography.display(18),
          ),
          const SizedBox(height: 12),
          SegmentedButton<String>(
            segments: const <ButtonSegment<String>>[
              ButtonSegment<String>(
                value: 'exchange',
                label: Text('Size Exchange'),
              ),
              ButtonSegment<String>(
                value: 'return',
                label: Text('Return / Credit'),
              ),
            ],
            selected: <String>{_kind},
            onSelectionChanged: (v) => setState(() => _kind = v.first),
          ),
          if (_kind == 'exchange') ...<Widget>[
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _exchangeSize,
              decoration: const InputDecoration(labelText: 'Replacement size'),
              items: const <String>['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']
                  .map(
                    (s) => DropdownMenuItem<String>(value: s, child: Text(s)),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _exchangeSize = v);
              },
            ),
          ],
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _reason,
            decoration: const InputDecoration(labelText: 'Reason'),
            items:
                const <String>[
                      'Size runs big / small',
                      'Changed my mind on fit',
                      'Stitching or wash defect',
                    ]
                    .map(
                      (r) => DropdownMenuItem<String>(value: r, child: Text(r)),
                    )
                    .toList(),
            onChanged: (v) {
              if (v != null) setState(() => _reason = v);
            },
          ),
          const SizedBox(height: 14),
          GebPrimaryButton(
            label: 'Schedule Shiprocket Reverse Pickup',
            onPressed: () async {
              final created = await widget.viewModel.requestExchangeOrReturn(
                orderId: widget.order.id,
                kind: _kind,
                reason: _reason,
                exchangeSize: _kind == 'exchange' ? _exchangeSize : null,
              );
              if (context.mounted && created != null) {
                Navigator.of(context).pop();
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(
                      'Reverse pickup booked! AWB: ${created.reverseAwb ?? 'Scheduled'}',
                    ),
                  ),
                );
              }
            },
          ),
        ],
      ),
    );
  }
}

class _SupportTicketSheet extends StatefulWidget {
  const _SupportTicketSheet({required this.viewModel});

  final AccountViewModel viewModel;

  @override
  State<_SupportTicketSheet> createState() => _SupportTicketSheetState();
}

class _SupportTicketSheetState extends State<_SupportTicketSheet> {
  final TextEditingController _subjCtrl = TextEditingController();
  final TextEditingController _msgCtrl = TextEditingController();
  String _cat = 'order';

  @override
  void dispose() {
    _subjCtrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        18,
        16,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text('NEW SUPPORT TICKET', style: GebTypography.display(18)),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _cat,
            decoration: const InputDecoration(labelText: 'Category'),
            items: const <DropdownMenuItem<String>>[
              DropdownMenuItem<String>(value: 'order', child: Text('Order')),
              DropdownMenuItem<String>(
                value: 'sizing',
                child: Text('Sizing & Fit'),
              ),
              DropdownMenuItem<String>(
                value: 'return',
                child: Text('Return / Exchange'),
              ),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _cat = v);
            },
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _subjCtrl,
            decoration: const InputDecoration(labelText: 'Subject'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _msgCtrl,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'How can we help?'),
          ),
          const SizedBox(height: 14),
          GebPrimaryButton(
            label: 'Submit Ticket',
            onPressed: () async {
              if (_subjCtrl.text.trim().isEmpty ||
                  _msgCtrl.text.trim().isEmpty) {
                return;
              }
              final ok = await widget.viewModel.createTicket(
                subject: _subjCtrl.text.trim(),
                category: _cat,
                message: _msgCtrl.text.trim(),
              );
              if (ok && context.mounted) Navigator.of(context).pop();
            },
          ),
        ],
      ),
    );
  }
}
