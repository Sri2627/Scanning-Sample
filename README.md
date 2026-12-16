# Scanning-Sample
 Dynamsoft Web TWAIN (DWT) Integration Documentation

Project: CVR Document Scanning and Upload
Component: Dynamsoft Dynamic Web TWAIN (DWT)
Purpose: Scanner installation, virtual scanner testing, SSL configuration, iframe support, and troubleshooting.

1. Overview

Dynamsoft Web TWAIN enables browser-based applications to communicate with scanners and capture documents.

For the CVR application, it supports:

Scanning DMV documents directly from the browser.
Selecting available scanner devices.
Previewing scanned documents.
Uploading scanned documents to the CVR backend.
Testing scanner functionality using a virtual scanner.

The solution uses a locally installed Dynamsoft Service to communicate with supported scanning devices.

2. Dynamsoft Service Installation
Installer

Dynamsoft Web TWAIN Service v19.5.1

Download Dynamsoft Service Installer (.msi)

Installation steps
Download the MSI installer.
Run the installer on the Windows machine or VM.
Complete the installation.
Verify that the Dynamsoft Service is running.
Open the CVR application.
Initialize Dynamsoft Web TWAIN.
Verify that the application can detect the service.
Service connectivity

The browser communicates with the locally installed Dynamsoft Service.

Example local endpoints:

https://127.0.0.1:18623/
wss://127.0.0.1:18623/
 
http://127.0.0.1:18622/
ws://127.0.0.1:18622/

These are relevant when troubleshooting the WebSocket errors previously observed in the CVR DEV environment.

Important: The service version should be compatible with the DWT JavaScript SDK version used by the application.

3. Virtual Scanner Installation
Purpose

A virtual scanner allows developers to test document scanning without requiring a physical scanner.

This is particularly useful for:

Local development.
DEV and QA environments.
Testing scanning functionality on Windows VMs.
Validating scanner selection and document capture.
Download links
Component	Link
Virtual scanner documentation	Dynamsoft documentation
32-bit virtual scanner	https://www.dynamsoft.com/download/TWAIN/twainds.win32.installer.2.1.3.msi
64-bit virtual scanner	https://www.dynamsoft.com/download/TWAIN/twainds.win64.installer.2.1.3.msi

Dynamsoft recommends a virtual scanner provided by the TWAIN Working Group for testing when a physical scanner is unavailable.

Testing procedure
Install the virtual scanner.
Ensure the Dynamsoft Service is running.
Open the CVR document scanning screen.
Initialize the DWT component.
Retrieve available scanner devices.
Select the virtual scanner.
Start scanning.
Verify that the scanned image appears in the preview.
Test document upload through the CVR API.

Expected result: The application successfully captures a document using the virtual scanner without requiring physical scanner hardware.

4. Dynamsoft Online Demo

Demo URL:

https://demo.dynamsoft.com/web-twain/

Purpose

The official demo can help distinguish scanner installation problems from CVR application integration issues.

The demo supports browser-based document capture and upload using supported scanner interfaces.

Validation steps
Install the Dynamsoft Service.
Install a physical or virtual scanner.
Open the official demo.
Verify scanner detection.
Scan a sample document.
Confirm that the captured image is displayed.
Troubleshooting interpretation
Demo result	CVR result	Possible issue
Working	Working	Basic integration successful
Working	Not working	CVR configuration, browser permissions, or iframe restrictions
Not working	Not working	Service, scanner driver, certificate, or browser issue
Scanner detected	Scan fails	Driver or scanner communication issue
5. SSL Certificate Configuration

Official documentation:

Change Dynamsoft Service Certificate

Purpose

The Dynamsoft Service uses HTTPS/WSS communication for secure browser-to-local-service connectivity.

SSL certificate configuration becomes important when the browser cannot establish a trusted connection to the local service.

Certificate replacement procedure

According to Dynamsoft documentation:

Generate a certificate for 127.0.0.1 with an RSA private key.
Rename the certificate and key:
server.pem
server_key.pem
Locate the Dynamsoft Service installation directory.
Open its cert folder.
Back up the existing certificate files.
Replace them with the new files.
Restart the Dynamsoft Service.

Dynamsoft also supports updating certificates through its service configuration page.

Important considerations
The certificate must be valid for the hostname or IP address being accessed.
The browser must trust the certificate chain.
A certificate issued for an application domain is not automatically valid for 127.0.0.1.
Certificate replacement should be coordinated with IT/security teams.

CVR recommendation: First validate the default Dynamsoft certificate configuration. Replace certificates only when required by your organization's security policy or a confirmed certificate issue.

6. Chromium 142+ Local Network Access and iframe Support

Official documentation:

Chromium 142 Local Network Access Issue

Background

Browser local-network access restrictions can affect communication between a hosted web application and services running on the user's machine.

This is particularly relevant when Dynamsoft Web TWAIN runs inside an iframe.

CVR use case

Example architecture:

CVR Web Application
       |
       v
Document Scanning Component
       |
       v
Dynamsoft Web TWAIN SDK
       |
       v
Dynamsoft Local Service
       |
       v
Physical / Virtual Scanner

If the scanning component is embedded in an iframe, browser permissions and iframe configuration may affect access to the local service.

Recommended checks

1. Browser permissions

Check whether the browser requests permission to access local-network devices or services.

2. iframe configuration

For browser versions that support the relevant Permissions Policy feature, evaluate:

This is an illustrative configuration, not a verified universal fix. Confirm the exact directive and browser support against the linked Chromium/Dynamsoft documentation before deployment.

3. Parent application configuration

Check whether the parent application restricts browser permissions through its HTTP headers.

4. Service communication

Use browser developer tools to inspect requests to:

127.0.0.1:18623
127.0.0.1:18622

5. Browser compatibility

Validate scanning functionality in the versions of Chrome and Edge approved for CVR.

Note: The exact Chromium FAQ content could not be retrieved, so the iframe guidance above should be treated as an implementation checklist rather than a confirmed vendor-specific configuration.

7. Troubleshooting WebSocket Connection Failures
Observed issue

The CVR DEV environment previously reported:

dynamsoft.webtwain.min.mjs:67
WebSocket connection to
'wss://127.0.0.1:18623/' failed
 
dynamsoft.webtwain.min.mjs:67
WebSocket connection to
'ws://127.0.0.1:18622/' failed
Possible causes and resolutions
Possible cause	Recommended action
Dynamsoft Service not installed	Install the service MSI
Service not running	Restart the Dynamsoft Service
Browser permission blocked	Review local-network access permissions
Certificate issue	Validate certificate trust and hostname
iframe restrictions	Review iframe Permissions Policy
Firewall or endpoint security	Verify localhost connectivity
SDK/service version mismatch	Verify compatible versions
Recommended troubleshooting sequence
Confirm the Dynamsoft Service installation.
Verify that the service process is running.
Check the browser developer console.
Test the official Dynamsoft demo.
Verify the localhost service connection.
Check certificate-related errors.
Validate local-network access permissions.
Review iframe restrictions if applicable.
Retest the CVR scanning workflow.
8. CVR Integration Validation Checklist
Test scenario	Expected result
Dynamsoft Service installation	Service installs successfully
Service initialization	DWT connects to the local service
Virtual scanner detection	Scanner appears in the device list
Physical scanner detection	Connected scanner is available
Document scanning	Image is captured successfully
Document preview	Captured image is displayed
PDF upload	PDF can be uploaded through CVR
SSL communication	No certificate-related connection failures
iframe integration	Scanner works inside the embedded component
Chrome/Edge compatibility	Supported browsers can scan documents
Document submission	Scanned document reaches the backend API
CVR-specific workflow

The expected end-to-end document scanning workflow is:

Open an existing CVR transaction.
Navigate to the document scanning/upload section.
Initialize Dynamsoft Web TWAIN.
Select a scanner.
Scan and preview the document.
Select the appropriate DMV document type.
Upload the document using the CVR document API.
Verify successful document storage and retrieval.
Allow submission only when the transaction status satisfies the CVR submission rules.
9. Reference Links
Category	Reference
Dynamsoft Service Installer	Download v19.5.1
Virtual Scanner	Installation documentation
Official Demo	Dynamsoft Web TWAIN Demo
SSL Configuration	Certificate configuration
iframe / Chromium 142	Local Network Access documentation
Summary

For successful Dynamsoft Web TWAIN integration in CVR, the key requirements are:

Install the correct Dynamsoft Service.
Configure a physical or virtual scanner.
Validate scanning using the official demo.
Ensure secure localhost communication.
Address Chromium local-network access restrictions.

Verify iframe permissions when embedding the scanning component.
Test the complete CVR document scanning and upload workflow.

This documentation can serve as a starting point for the CVR development, QA, and environment support teams.


Installer

https://www.dynamsoft.com/web-twain/docs/faq/download-virtual-scanner-for-testing.html
https://download2.dynamsoft.com/Demo/DWT/Resources/dist/19.5.1/DynamicWebTWAINServiceSetup.msi

Demo 

https://demo.dynamsoft.com/web-twain/

SSL

https://www.dynamsoft.com/web-twain/docs/faq/change-dynamsoft-service-certificate.html

Iframe
https://www.dynamsoft.com/web-twain/docs/faq/chromium-142-local-network-access-issue.html#if-running-inside-an-iframe

