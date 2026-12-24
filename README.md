# Makcu Tester

A modern web application designed to test and configure MAKCU devices, a custom input device. This tool provides a serial console interface to interact with the device, perform performance tests, and configure its parameters.

## 🌐 Live Demo

Open [MAKCU Tester](https://makcu.dma.sale/).

## 🎯 Purpose

This web application serves as a diagnostic and configuration tool for MAKCU devices, enabling:

- Bidirectional serial communication with the device
- Performance testing and benchmarking
- Mouse button and event monitoring
- Device parameter configuration
- Real-time data and event visualization
- Precision and response testing


## 📦 Installation

1. Clone the repository:
```bash
git clone https://github.com/heicat1337/makcu-tester.git
cd makcu-tester
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

The application will be available at `http://localhost:3000`

## Local preview

To preview the production build on port 3173, run the following from the project root.

```bash
npm ci
npm run build
python3 -m http.server 3173 --bind 127.0.0.1 --directory build
```

Open [the local preview](http://127.0.0.1:3173). The button diagram works with a regular mouse. For hardware tests, open the page in a desktop browser with Web Serial support, select firmware 3.0 or 3.2, then connect the device. Use HTTPS when serving the app on a domain.

The automatic tests send real mouse input. Keep the pointer inside the test area during the button test and benchmark. For the aim test, click the center crosshair once per target. The terminal keeps the latest 1,000 log entries and supports command history with the up and down arrow keys.

## 🧪 Testing

Run the test suite with:
```bash
npm test
```

## 🏗️ Building for Production

To create a production build:
```bash
npm run build
```

## Automatic deployment

Push to `main` to update [makcu.dma.sale](https://makcu.dma.sale/). Compare the [live revision](https://makcu.dma.sale/revision.txt) with `git rev-parse origin/main` after fetching. The preview on port 3173 runs independently.

The server's [systemd timer](deploy/makcu-deploy.timer) checks the public GitHub repository 60 seconds after each run finishes. The [service](deploy/makcu-deploy.service) runs as `makcu-deploy` without GitHub credentials. For a new commit, the [deployment script](deploy/makcu-deploy.py) checks out a clean copy, installs locked dependencies, runs tests and builds the app. If another push arrives during the build, the next run picks up the latest commit.

[Nginx](deploy/makcu.dma.sale.conf) serves `/var/www/makcu.dma.sale/releases/current`. A successful build replaces the symlink atomically. Failed HTTPS checks restore the previous release. A failed commit can retry after ten minutes, and a new commit bypasses that delay. To revert a published change, push a revert commit to `main`.

Check the schedule and recent deployment logs on the server with

```bash
systemctl list-timers makcu-deploy.timer
journalctl -u makcu-deploy.service -n 80 --no-pager
```

Only website files are published. Changes to the deployment script in `/usr/local/libexec`, the systemd units in `/etc/systemd/system` or the Nginx site configuration require a separate administrator update.

## 🤝 Contributing

We welcome contributions! Please feel free to submit a Pull Request. For major changes, please open an issue first to discuss what you would like to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is open source and available under the MIT License.



