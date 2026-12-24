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
git clone https://github.com/yourusername/makcu-tester.git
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

The live site uses the static files under `/var/www/makcu.dma.sale`. Its [Nginx configuration](deploy/makcu.dma.sale.conf) serves both direct HTTPS and Cloudflare requests. Certbot uses `/var/www/makcu-acme` for certificate renewal. The local preview on port 3173 runs independently.

## 🤝 Contributing

We welcome contributions! Please feel free to submit a Pull Request. For major changes, please open an issue first to discuss what you would like to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is open source and available under the MIT License.



