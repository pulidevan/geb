import 'package:material_ui/material_ui.dart';

import '../../../../config/geb_config.dart';
import '../../../core/geb_theme.dart';
import '../../../core/geb_widgets.dart';
import '../../home/view_models/catalog_view_model.dart';
import '../view_models/cart_view_model.dart';

class CartView extends StatefulWidget {
  const CartView({
    super.key,
    required this.viewModel,
    required this.catalogViewModel,
    required this.onStartShopping,
    required this.onProceedCheckout,
  });

  final CartViewModel viewModel;
  final CatalogViewModel catalogViewModel;
  final VoidCallback onStartShopping;
  final VoidCallback onProceedCheckout;

  @override
  State<CartView> createState() => _CartViewState();
}

class _CartViewState extends State<CartView> {
  final TextEditingController _couponCtrl = TextEditingController();

  @override
  void dispose() {
    _couponCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final vm = widget.viewModel;
        final cart = vm.cart;
        final threshold =
            widget.catalogViewModel.policies.freeShippingThreshold;

        if (cart == null || cart.lines.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  const Icon(
                    Icons.shopping_bag_outlined,
                    size: 48,
                    color: GebColors.ink,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'YOUR BAG IS FEELING LIGHT',
                    textAlign: TextAlign.center,
                    style: GebTypography.display(22),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Free shipping unlocks at ${GebConfig.formatInr(threshold)}. Use code FIRST10 for 10% off your first drop.',
                    textAlign: TextAlign.center,
                    style: GebTypography.body(13.5, color: GebColors.muted),
                  ),
                  const SizedBox(height: 18),
                  GebPrimaryButton(
                    label: 'Explore Drop 12',
                    onPressed: widget.onStartShopping,
                  ),
                ],
              ),
            ),
          );
        }

        final remaining = threshold - cart.itemSubtotal;
        final progress = (cart.itemSubtotal / threshold)
            .clamp(0.0, 1.0)
            .toDouble();

        return Column(
          children: <Widget>[
            // Free Shipping Bar
            Container(
              width: double.infinity,
              color: GebColors.surface,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    remaining <= 0
                        ? 'Free shipping unlocked across India.'
                        : '${GebConfig.formatInr(remaining)} away from free shipping.',
                    style: GebTypography.body(
                      13,
                      weight: FontWeight.w700,
                      color: remaining <= 0
                          ? GebColors.successText
                          : GebColors.ink,
                    ),
                  ),
                  const SizedBox(height: 6),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                      value: progress,
                      minHeight: 6,
                      backgroundColor: GebColors.tile,
                      valueColor: const AlwaysStoppedAnimation<Color>(
                        GebColors.success,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: <Widget>[
                  for (final line in cart.lines)
                    Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: GebColors.surface,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: GebColors.linePanel),
                      ),
                      child: Row(
                        children: <Widget>[
                          SizedBox(
                            width: 72,
                            height: 72,
                            child: GebLookbookImage(
                              url: GebConfig.lookbookFor(
                                line.productHandle,
                                colour: line.colour.isEmpty
                                    ? null
                                    : line.colour,
                              ).first.url,
                              fallbackLabel: line.title,
                              swatchColor: GebColors.parseHex(
                                '',
                                colourName: line.colour,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  line.title,
                                  style: GebTypography.body(
                                    14,
                                    weight: FontWeight.w700,
                                  ),
                                ),
                                if (line.subtitle.isNotEmpty)
                                  Text(
                                    line.subtitle,
                                    style: GebTypography.body(
                                      12,
                                      color: GebColors.muted,
                                    ),
                                  ),
                                const SizedBox(height: 6),
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: <Widget>[
                                    Text(
                                      GebConfig.formatInr(line.lineTotal),
                                      style: GebTypography.body(
                                        14,
                                        weight: FontWeight.w700,
                                      ),
                                    ),
                                    Row(
                                      children: <Widget>[
                                        _QtyBtn(
                                          icon: Icons.remove,
                                          onTap: vm.isBusy
                                              ? null
                                              : () => vm.changeQuantity(
                                                  line.id,
                                                  line.quantity - 1,
                                                ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 10,
                                          ),
                                          child: Text(
                                            '${line.quantity}',
                                            style: GebTypography.body(
                                              13.5,
                                              weight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                        _QtyBtn(
                                          icon: Icons.add,
                                          onTap: vm.isBusy
                                              ? null
                                              : () => vm.changeQuantity(
                                                  line.id,
                                                  line.quantity + 1,
                                                ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                  // Coupon Box
                  const SizedBox(height: 6),
                  Row(
                    children: <Widget>[
                      Expanded(
                        child: TextField(
                          controller: _couponCtrl,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(
                            hintText: 'Coupon code (try FIRST10)',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: GebColors.ink,
                          foregroundColor: GebColors.ground,
                          minimumSize: const Size(84, 46),
                        ),
                        onPressed: vm.isBusy
                            ? null
                            : () => vm.applyCoupon(_couponCtrl.text),
                        child: const Text('Apply'),
                      ),
                    ],
                  ),
                  if (vm.couponNotice != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        vm.couponNotice!,
                        style: GebTypography.body(
                          12.5,
                          weight: FontWeight.w700,
                          color: GebColors.successText,
                        ),
                      ),
                    ),
                  if (vm.error != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        vm.error!,
                        style: GebTypography.body(
                          12.5,
                          weight: FontWeight.w600,
                          color: GebColors.discountText,
                        ),
                      ),
                    ),

                  const SizedBox(height: 16),

                  // Summary Panel
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: GebColors.surface,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: GebColors.linePanel),
                    ),
                    child: Column(
                      children: <Widget>[
                        _SummaryRow(
                          label: 'Subtotal',
                          value: GebConfig.formatInr(cart.itemSubtotal),
                        ),
                        if (cart.discountTotal > 0)
                          _SummaryRow(
                            label: 'Discount (${cart.promoCodes.join(', ')})',
                            value:
                                '-${GebConfig.formatInr(cart.discountTotal)}',
                            highlight: true,
                          ),
                        _SummaryRow(
                          label: 'Estimated delivery',
                          value: remaining <= 0
                              ? 'FREE'
                              : GebConfig.formatInr(
                                  widget.catalogViewModel.policies.shippingRate,
                                ),
                        ),
                        const Divider(height: 18),
                        _SummaryRow(
                          label: 'Bag Total (incl. GST)',
                          value: GebConfig.formatInr(
                            (cart.itemSubtotal - cart.discountTotal) +
                                (remaining <= 0
                                    ? 0
                                    : widget
                                          .catalogViewModel
                                          .policies
                                          .shippingRate),
                          ),
                          bold: true,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            Container(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
              decoration: const BoxDecoration(
                color: GebColors.ground,
                border: Border(top: BorderSide(color: GebColors.line)),
              ),
              child: GebPrimaryButton(
                label: 'Proceed to checkout',
                icon: Icons.lock_outline,
                isLoading: vm.isBusy,
                onPressed: widget.onProceedCheckout,
              ),
            ),
          ],
        );
      },
    );
  }
}

class _QtyBtn extends StatelessWidget {
  const _QtyBtn({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: GebColors.line),
        ),
        child: Icon(icon, size: 16),
      ),
    );
  }
}

class _SummaryRow extends StatelessWidget {
  const _SummaryRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.highlight = false,
  });

  final String label;
  final String value;
  final bool bold;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: <Widget>[
          Text(
            label,
            style: GebTypography.body(
              bold ? 14.5 : 13.5,
              weight: bold ? FontWeight.w700 : FontWeight.w400,
            ),
          ),
          Text(
            value,
            style: GebTypography.body(
              bold ? 15 : 13.5,
              weight: bold || highlight ? FontWeight.w700 : FontWeight.w600,
              color: highlight ? GebColors.successText : GebColors.ink,
            ),
          ),
        ],
      ),
    );
  }
}
