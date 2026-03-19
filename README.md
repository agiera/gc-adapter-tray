# GameCube adapter tray menu for status icon

Displays a status icon indicating what mode your GameCube adapter is in. Adapter needs to implement custom vendor hooks for getting and setting mode. PR pending for HHL GameCube pocket plus, but the fork with it implemented is [here](https://github.com/agiera/).


![Demo](./resources/demo.gif)


# Install

## fedora

```bash
sudo dnf install ffmpeg-libs
sudo dnf install libudev-devel
sudo dnf install gnome-shell-extension-appindicator
# log out and then back in to refresh extensions
gnome-extensions enable appindicatorsupport@rgcjonas.gmail.com
./install.sh
```

# Rebuild Distributables

## Linux

```bash
npm run build:linux
```

## Windows

```bash
npm run build:windows
```
