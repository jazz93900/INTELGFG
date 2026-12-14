# SIGNVERSE Local Intel OpenVINO Service

This optional microservice enables local Intel CPU / Intel Iris Xe / Arc GPU inference via OpenVINO Runtime for offline demonstrations on Intel-powered laptops.

> **Important:** The browser version of SIGNVERSE already runs full client-side hand landmark inference via MediaPipe Tasks Vision with zero local setup. Use this service only when you have installed OpenVINO Runtime and converted/placed a 21-point hand landmark OpenVINO IR model (`models/hand_landmark.xml` + `.bin`).

See [../docs/OPENVINO_GUIDE.md](../docs/OPENVINO_GUIDE.md) for setup instructions.
