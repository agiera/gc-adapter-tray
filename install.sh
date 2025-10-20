#!/bin/bash
set -e

# Install udev rules
echo 'SUBSYSTEM=="usb", ATTR{idVendor}=="057e", MODE="0666"' | sudo tee /etc/udev/rules.d/99-gcc-expansion-card.rules
echo 'SUBSYSTEM=="usb", ATTR{idVendor}=="045e", MODE="0666"' | sudo tee /etc/udev/rules.d/99-xbox.rules
sudo udevadm control --reload-rules
sudo udevadm trigger
echo "Udev rules installed. Please unplug and replug your device."

APP_NAME="gcc-expansion-card-tray"
INSTALL_DIR="$HOME/.local/bin"
AUTOSTART_DIR="$HOME/.config/autostart"

# Remove previous install
rm -f "$INSTALL_DIR/$APP_NAME.AppImage"
rm -rf "$INSTALL_DIR/resources"
rm -f "$AUTOSTART_DIR/$APP_NAME.desktop"

# Create directories
mkdir -p "$INSTALL_DIR"
mkdir -p "$AUTOSTART_DIR"

# Copy AppImage instead of unpacked version
cp "dist/GCC Expansion Card Tray-1.0.0.AppImage" "$INSTALL_DIR/$APP_NAME.AppImage"
chmod +x "$INSTALL_DIR/$APP_NAME.AppImage"
cp -r "resources" "$INSTALL_DIR/"

# Create autostart file
cat > "$AUTOSTART_DIR/$APP_NAME.desktop" << EOF
[Desktop Entry]
Type=Application
Name=GCC Expansion Card Tray
Comment=Monitor GCC expansion card status
Exec=$INSTALL_DIR/$APP_NAME.AppImage
Icon=$INSTALL_DIR/resources/gamecube-logo.png
Hidden=false
NoDisplay=false
X-GNOME-Autostart-enabled=true
StartupNotify=false
EOF

echo "Installation complete!"
echo "The app will start automatically on next login."
echo "To start now, run: $INSTALL_DIR/$APP_NAME.AppImage"
