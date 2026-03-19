const { Tray, app, Menu } = require('electron'); // Add Menu import
const { usb, getDeviceList } = require('usb');
const path = require('path');

const base_resource_path = path.join(__dirname, 'resources');

const gamecubeLogoPath = path.join(base_resource_path, 'gamecube-logo.png');
const xinputLogoPath = path.join(base_resource_path, 'xinput-logo.png');
const slippiLogoPath = path.join(base_resource_path, 'slippi-logo.png');
const switchLogoPath = path.join(base_resource_path, 'switch-logo.png');
const idlePath = path.join(base_resource_path, 'idle.png');

let tray = null;
let currentDevice = null;

const modeMap = {
  0x00: 'switch',
  0x01: 'xinput',
  0x02: 'gamecube',
  0x03: 'slippi',
};
const inverseModeMap = Object.fromEntries(
  Object.entries(modeMap).map(([key, value]) => [value, parseInt(key)])
);

function setTrayImage(imagePath) {
  if (imagePath === null || !imagePath) {
    tray.setImage(idlePath);
    return;
  }
  tray.setImage(imagePath);
}

function updateTrayIcon(state) {
  console.log(`Updating tray icon to state: ${state}`);
  if (state === 'gamecube') {
    setTrayImage(gamecubeLogoPath);
  } else if (state === 'xinput') {
    setTrayImage(xinputLogoPath);
  } else if (state === 'slippi') {
    setTrayImage(slippiLogoPath);
  } else if (state === 'switch') {
    setTrayImage(switchLogoPath);
  } else {
    setTrayImage(idlePath);
  }
}

// Returns true if a valid device is found
function isExpansionCardDevice(device) {
  const vendorId = device.deviceDescriptor.idVendor.toString(16).padStart(4, '0');
  const productId = device.deviceDescriptor.idProduct.toString(16).padStart(4, '0');
  
  // Check for Nintendo devices
  if (vendorId === '057e' && productId === '2009') {
    console.log(`Switch device detected: ${vendorId}:${productId}`);
    return true;
  } else if (vendorId === '045e' && productId === '028e') {
    console.log(`Microsoft device detected: ${vendorId}:${productId}`);
    return true;
  } else if (vendorId === '057e' && productId === '0337') {
    console.log(`Gamecube mode detected: ${vendorId}:${productId}`);
    return true;
  }
  return false;
}

function updateTrayWithDevice(device) {
  // Open the device if not already open
  if (!device.interfaces) {
    device.open();
  }

  // Vendor-specific request parameters
  const bmRequestType = 0xC0; // 0xC0 = IN | Vendor | Device
  const bRequest = 0x03;      // query device mode
  const wValue = 0x0000;      // vendor-specific value
  const wIndex = 0x0000;      // vendor-specific index
  const length = 8;          // Expected response length

  device.controlTransfer(
    bmRequestType,
    bRequest,
    wValue,
    wIndex,
    length,
    (error, data) => {
      if (error) {
        console.error('Control transfer failed:', error);
        updateTrayIcon('idle');
        return;
      }

      console.log('Device mode response:', data);
      if (!data || data.length < 1) {
        console.error('Invalid data received from device');
        updateTrayIcon('idle');
        return;
      }

      if (data[0] in modeMap) {
        updateTrayIcon(modeMap[data[0]]);
        return;
      }
      updateTrayIcon('idle');
    }
  );
}

function setDeviceMode(device, mode) {
  // Open the device if not already open
  if (!device.interfaces) {
    device.open();
  }

  modeBytes = inverseModeMap[mode];
  if (modeBytes === undefined) {
    console.error(`Invalid mode: ${mode}`);
    return;
  }

  // Vendor-specific request parameters
  const bmRequestType = 0x40; // 0x40 = OUT | Vendor | Device
  const bRequest = 0x04;      // set device mode
  const wValue = 0x0000;      // vendor-specific value
  const wIndex = 0x0000;      // vendor-specific index

  device.controlTransfer(
    bmRequestType,
    bRequest,
    wValue,
    wIndex,
    Buffer.from([modeBytes]),
    (error) => {
      if (error) {
        console.error('Control transfer (OUT) failed:', error);
      } else {
        console.log('Data sent successfully');
      }
    }
  );
}

function enterBootloader(device) {
  // Open the device if not already open
  if (!device.interfaces) {
    device.open();
  }

  // Vendor-specific request parameters
  const bmRequestType = 0x40; // 0x40 = OUT | Vendor | Device
  const bRequest = 0x05;
  const wValue = 0x0000;      // vendor-specific value
  const wIndex = 0x0000;      // vendor-specific index

  device.controlTransfer(
    bmRequestType,
    bRequest,
    wValue,
    wIndex,
    Buffer.from([0x01]),
    (error) => {
      if (error) {
        console.error('Bootloader control transfer failed:', error);
      } else {
        console.log('Bootloader command sent successfully');
      }
    }
  );
}

function getLEDBrightness(device, callback) {
  // Open the device if not already open
  if (!device.interfaces) {
    device.open();
  }

  // Vendor-specific request parameters
  const bmRequestType = 0xC0; // 0xC0 = IN | Vendor | Device
  const bRequest = 0x08;      // get LED brightness
  const wValue = 0x0000;      // vendor-specific value
  const wIndex = 0x0000;      // vendor-specific index
  const length = 1;           // Expected response length (1 byte)

  device.controlTransfer(
    bmRequestType,
    bRequest,
    wValue,
    wIndex,
    length,
    (error, data) => {
      if (error) {
        console.error('Get LED brightness control transfer failed:', error);
        callback(error, null);
      } else if (data && data.length > 0) {
        console.log('LED brightness response:', data[0]);
        callback(null, data[0]);
      } else {
        console.error('Invalid data received from device');
        callback(new Error('Invalid data'), null);
      }
    }
  );
}

function setLEDBrightness(device, brightness) {
  // Open the device if not already open
  if (!device.interfaces) {
    device.open();
  }

  // Validate brightness value (0-255)
  if (brightness < 0 || brightness > 255) {
    console.error(`Invalid brightness value: ${brightness}. Must be between 0 and 255.`);
    return;
  }

  // Vendor-specific request parameters
  const bmRequestType = 0x40; // 0x40 = OUT | Vendor | Device
  const bRequest = 0x09;      // set LED brightness
  const wValue = 0x0000;      // vendor-specific value
  const wIndex = 0x0000;      // vendor-specific index

  device.controlTransfer(
    bmRequestType,
    bRequest,
    wValue,
    wIndex,
    Buffer.from([brightness]),
    (error) => {
      if (error) {
        console.error('Set LED brightness control transfer failed:', error);
      } else {
        console.log(`LED brightness set to ${brightness}`);
      }
    }
  );
}

async function updateModeWithDevice(device) {
  if (!device || !isExpansionCardDevice(device)) {
    updateTrayIcon('idle');
    return;
  }
  currentDevice = device;

  updateTrayWithDevice(device);
}


function updateMode() {
  for (const device of getDeviceList()) {
    if (isExpansionCardDevice(device)) {
      updateModeWithDevice(device);
      return;
    }
  }
  updateTrayIcon('idle');
}


app.on('ready', () => {

  // for the first time this app starts set it to auto start at login
  const { openAtLogin } = app.getLoginItemSettings();
  if (openAtLogin === null) {
    app.setLoginItemSettings({
      openAtLogin: true,
      openAsHidden: true,
      name: 'GCC Expansion Card Tray',
    });
  }

  tray = new Tray(idlePath);
  tray.setToolTip('GCC Expansion Card Tray Icon');
  // Create context menu
  const contextMenu = Menu.buildFromTemplate([
    // Only show "Open at login" if the platform supports it
    // Don't show for linux as it's not supported
    ...process.platform !== 'linux' ? [
      {
        label: 'Open at login',
        type: 'checkbox',
        // default login setting should be true
        checked: app.getLoginItemSettings().openAtLogin,
        click: () => {
          // swap settings
          const { openAtLogin } = app.getLoginItemSettings();
          app.setLoginItemSettings({
            openAtLogin: !openAtLogin,
            openAsHidden: true,
            name: 'GCC Expansion Card Tray'
          });
        }
      },
    ]: [],
    {
      label: 'Switch',
      click: () => {
        if (currentDevice) {
          setDeviceMode(currentDevice, 'switch');
        }
      }
    },
    {
      label: 'XInput',
      click: () => {
        if (currentDevice) {
          setDeviceMode(currentDevice, 'xinput');
        }
      }
    },
    {
      label: 'GameCube',
      click: () => {
        if (currentDevice) {
          setDeviceMode(currentDevice, 'gamecube');
        }
      }
    },
    {
      label: 'Slippi',
      click: () => {
        if (currentDevice) {
          setDeviceMode(currentDevice, 'slippi');
        }
      }
    },
    {
      label: 'Enter Bootloader',
      click: () => {
        if (currentDevice) {
          enterBootloader(currentDevice);
        }
      }
    },
    { type: 'separator' },
    {
      label: 'LED Brightness',
      submenu: Array.from({ length: 52 }, (_, i) => {
        const brightnessValue = i * 5; // 0, 5, 10, ..., 255
        return {
          label: `${brightnessValue}`,
          click: () => {
            if (currentDevice) {
              setLEDBrightness(currentDevice, brightnessValue);
            }
          }
        };
      })
    },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);

  // handle device activity
  usb.on('attach', function(device) {
    const productId = device.deviceDescriptor.idProduct.toString(16).padStart(4, '0');
    console.log(`USB device added: ${productId}`);
    updateModeWithDevice(device);
    setTimeout(() => {
      updateMode();
    }, 1000);
  });

  usb.on('detach', function(device) {
    const productId = device.deviceDescriptor.idProduct.toString(16).padStart(4, '0');
    if (currentDevice.deviceDescriptor.productId === productId) {
      currentDevice = null;
      updateTrayIcon('idle');
    }
    setTimeout(() => {
      updateMode();
    }, 1000);
  });

  updateMode();
});
