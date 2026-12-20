import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../config/geb_config.dart';
import '../../../../domain/models/geb_models.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';

class OrderConfirmationView extends StatelessWidget {
  const OrderConfirmationView({super.key, required this.order});

  final GebOrderSummary order;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('ORDER LOCKED IN', style: GebTypography.display(20)),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: <Widget>[
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: GebColors.ink,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: GebColors.signal,
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    order.paymentMethod == 'cod'
                        ? 'CASH ON DELIVERY · OTP VERIFIED'
                        : 'PAID · RAZORPAY',
                    style: GebTypography.body(10.5, weight: FontWeight.w800),
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  order.orderNumber,
                  style: GebTypography.display(28, color: GebColors.darkText),
                ),
                const SizedBox(height: 4),
                Text(
                  'Estimated delivery: ${order.estimatedDelivery} · Total ${GebConfig.formatInr(order.total)}',
                  style: GebTypography.body(13, color: GebColors.darkTextMuted),
                ),
              ],
            ),
          ),

          const SizedBox(height: 18),
          Text('LIVE ORDER TIMELINE', style: GebTypography.label()),
          const SizedBox(height: 8),
          for (final step in order.timeline)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                step.state == 'done'
                    ? Icons.check_circle
                    : step.state == 'current'
                    ? Icons.radio_button_checked
                    : Icons.radio_button_unchecked,
                color: step.state == 'current'
                    ? GebColors.signal
                    : GebColors.ink,
              ),
              title: Text(
                step.label,
                style: GebTypography.body(13.5, weight: FontWeight.w700),
              ),
              subtitle: Text(
                step.detail,
                style: GebTypography.body(12, color: GebColors.muted),
              ),
            ),

          const SizedBox(height: 16),
          Text('ITEMS', style: GebTypography.label()),
          const SizedBox(height: 8),
          for (final item in order.items)
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: GebColors.surface,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: GebColors.linePanel),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: <Widget>[
                  Expanded(
                    child: Text(
                      '${item.title} (${item.colour} · ${item.size}) × ${item.quantity}',
                      style: GebTypography.body(13.5, weight: FontWeight.w600),
                    ),
                  ),
                  Text(
                    GebConfig.formatInr(item.total),
                    style: GebTypography.body(13.5, weight: FontWeight.w700),
                  ),
                ],
              ),
            ),

          const SizedBox(height: 14),
          GebSecondaryButton(
            label: 'Open Printable GST Tax Invoice',
            icon: Icons.receipt_long_outlined,
            onPressed: () {
              final uri = Uri.parse(
                '${GebConfig.storefrontUrl}/orders/${order.id}/invoice',
              );
              launchUrl(uri, mode: LaunchMode.externalApplication);
            },
          ),
          const SizedBox(height: 10),
          GebPrimaryButton(
            label: 'Continue shopping',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }
}
