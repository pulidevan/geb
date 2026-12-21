import 'package:material_ui/material_ui.dart';

import '../../config/geb_config.dart';
import '../../domain/models/geb_models.dart';
import 'geb_theme.dart';

class GebLookbookImage extends StatelessWidget {
  const GebLookbookImage({
    super.key,
    required this.url,
    required this.fallbackLabel,
    this.swatchColor = GebColors.ink,
    this.showAiBadge = false,
    this.borderRadius = 6,
    this.fit = BoxFit.cover,
  });

  final String url;
  final String fallbackLabel;
  final Color swatchColor;
  final bool showAiBadge;
  final double borderRadius;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(borderRadius),
      child: Container(
        color: GebColors.tile,
        child: Stack(
          fit: StackFit.expand,
          children: <Widget>[
            Image.network(
              url,
              fit: fit,
              errorBuilder: (context, error, stackTrace) {
                return _GarmentFallbackTile(
                  label: fallbackLabel,
                  swatchColor: swatchColor,
                );
              },
              loadingBuilder: (context, child, progress) {
                if (progress == null) return child;
                return Center(
                  child: SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: GebColors.ink.withValues(alpha: 0.5),
                    ),
                  ),
                );
              },
            ),
            if (showAiBadge)
              Positioned(
                left: 6,
                bottom: 6,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 2.5,
                  ),
                  decoration: BoxDecoration(
                    color: GebColors.ink.withValues(alpha: 0.78),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    'AI preview',
                    style: GebTypography.body(
                      10,
                      weight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _GarmentFallbackTile extends StatelessWidget {
  const _GarmentFallbackTile({required this.label, required this.swatchColor});

  final String label;
  final Color swatchColor;

  @override
  Widget build(BuildContext context) {
    final isLight = swatchColor.computeLuminance() > 0.65;
    return Container(
      color: isLight ? GebColors.tileDeep : GebColors.tile,
      padding: const EdgeInsets.all(8),
      alignment: Alignment.center,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            Icon(Icons.checkroom_outlined, size: 36, color: swatchColor),
            const SizedBox(height: 4),
            Text('GEB', style: GebTypography.display(14, color: GebColors.ink)),
          ],
        ),
      ),
    );
  }
}

class GebProductCard extends StatelessWidget {
  const GebProductCard({
    super.key,
    required this.product,
    required this.isWishlisted,
    required this.onTap,
    required this.onToggleWishlist,
  });

  final GebProduct product;
  final bool isWishlisted;
  final VoidCallback onTap;
  final VoidCallback onToggleWishlist;

  @override
  Widget build(BuildContext context) {
    final primaryColour = product.colours.isNotEmpty
        ? product.colours.first
        : null;
    final lookbook = GebConfig.lookbookFor(
      product.handle,
      colour: primaryColour?.name,
      explicitImages: product.images,
    );
    final heroUrl = lookbook.isNotEmpty ? lookbook.first.url : '';
    final swatch = primaryColour != null
        ? GebColors.parseHex(primaryColour.hex, colourName: primaryColour.name)
        : GebColors.ink;

    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          AspectRatio(
            aspectRatio: 1,
            child: Stack(
              children: <Widget>[
                Positioned.fill(
                  child: GebLookbookImage(
                    url: heroUrl,
                    fallbackLabel: product.title,
                    swatchColor: swatch,
                    showAiBadge: product.images.isEmpty,
                  ),
                ),
                Positioned(
                  top: 8,
                  left: 8,
                  right: 48,
                  child: Wrap(
                    spacing: 4,
                    runSpacing: 4,
                    children: <Widget>[
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: GebColors.ground,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          product.fit,
                          style: GebTypography.body(
                            10.5,
                            weight: FontWeight.w700,
                          ),
                        ),
                      ),
                      if (product.badge != null && product.badge!.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: GebColors.signal,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            product.badge!.toUpperCase(),
                            style: GebTypography.body(
                              10.5,
                              weight: FontWeight.w800,
                              color: GebColors.ink,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                Positioned(
                  top: 4,
                  right: 4,
                  child: IconButton(
                    tooltip: isWishlisted
                        ? 'Remove from wishlist'
                        : 'Save to wishlist',
                    onPressed: onToggleWishlist,
                    icon: Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: GebColors.ground.withValues(alpha: 0.92),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        isWishlisted ? Icons.favorite : Icons.favorite_border,
                        size: 17,
                        color: GebColors.ink,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 7),
          if (product.colours.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                children: <Widget>[
                  for (final c in product.colours.take(5))
                    Container(
                      width: 12,
                      height: 12,
                      margin: const EdgeInsets.only(right: 4),
                      decoration: BoxDecoration(
                        color: GebColors.parseHex(c.hex, colourName: c.name),
                        shape: BoxShape.circle,
                        border: Border.all(color: GebColors.subtle, width: 0.8),
                      ),
                    ),
                ],
              ),
            ),
          if (product.category != null)
            Text(
              product.category!.name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: GebTypography.body(11.5, color: GebColors.muted),
            ),
          const SizedBox(height: 1),
          Text(
            product.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: GebTypography.body(13.5, weight: FontWeight.w600),
          ),
          const SizedBox(height: 3),
          Wrap(
            spacing: 5,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[
              Text(
                GebConfig.formatInr(product.price),
                style: GebTypography.body(13.5, weight: FontWeight.w700),
              ),
              if (product.mrp > product.price) ...<Widget>[
                Text(
                  GebConfig.formatInr(product.mrp),
                  style: GebTypography.body(
                    11.5,
                    color: GebColors.muted,
                    decoration: TextDecoration.lineThrough,
                  ),
                ),
                Text(
                  '${product.discountPercent}% off',
                  style: GebTypography.body(
                    11.5,
                    weight: FontWeight.w700,
                    color: GebColors.discountText,
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class GebPrimaryButton extends StatelessWidget {
  const GebPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
    this.isAccent = false,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final bool isAccent;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final bg = isAccent ? GebColors.signal : GebColors.ink;
    final fg = isAccent ? GebColors.ink : GebColors.ground;
    return SizedBox(
      height: 50,
      width: double.infinity,
      child: ElevatedButton(
        style: ElevatedButton.styleFrom(
          backgroundColor: bg,
          foregroundColor: fg,
          disabledBackgroundColor: bg.withValues(alpha: 0.4),
          disabledForegroundColor: fg.withValues(alpha: 0.7),
          elevation: 0,
          shape: const StadiumBorder(),
        ),
        onPressed: isLoading ? null : onPressed,
        child: isLoading
            ? SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2, color: fg),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (icon != null) ...<Widget>[
                    Icon(icon, size: 18),
                    const SizedBox(width: 7),
                  ],
                  Flexible(
                    child: Text(
                      label,
                      overflow: TextOverflow.ellipsis,
                      style: GebTypography.body(
                        14.5,
                        weight: FontWeight.w700,
                        color: fg,
                      ),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

class GebSecondaryButton extends StatelessWidget {
  const GebSecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 50,
      width: double.infinity,
      child: OutlinedButton(
        style: OutlinedButton.styleFrom(
          foregroundColor: GebColors.ink,
          side: const BorderSide(color: GebColors.ink, width: 2),
          shape: const StadiumBorder(),
        ),
        onPressed: onPressed,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            if (icon != null) ...<Widget>[
              Icon(icon, size: 18),
              const SizedBox(width: 6),
            ],
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: GebTypography.body(14.5, weight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
