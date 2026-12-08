<div align="center">
  <img src="public/images/hemolink-mark.svg" alt="HemoLink Logo" width="64" height="76" />
  <h1>HemoLink — Bangladesh Blood Donation Network</h1>
  <p>
    <strong>Every drop counts. Every life matters.</strong><br />
    A lightweight, zero-framework PHP 8+ OOP MVC & MySQL web application connecting verified blood donors with patients and hospitals across Bangladesh.
  </p>

  <p>
    <a href="http://hemolink-shihab.free.nf" target="_blank">
      <img src="https://img.shields.io/badge/Live_Demo-hemolink--shihab.free.nf-db3446?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Demo" />
    </a>
    <img src="https://img.shields.io/badge/PHP-8.0%2B-777BB4?style=for-the-badge&logo=php&logoColor=white" alt="PHP 8+" />
    <img src="https://img.shields.io/badge/MySQL-MariaDB_10.2%2B-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
    <img src="https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="Vanilla JS" />
  </p>
</div>

---

## Overview

**HemoLink** streamlines emergency blood sourcing across major districts of Bangladesh by combining real-time donor eligibility filtering with rapid request broadcasting. Built from the ground up using a custom **Object-Oriented MVC architecture** in PHP 8+ and modular Vanilla JavaScript—without heavy external dependencies—it delivers fast performance on both local servers and shared hosting environments.

- **Live Deployment:** [http://hemolink-shihab.free.nf](http://hemolink-shihab.free.nf)

---

## Key Features

### Public & Emergency Discovery
- **Smart Donor Finder:** Filter available donors dynamically by **Blood Group** (`A+`, `A-`, `B+`, `B-`, `O+`, `O-`, `AB+`, `AB-`), **District**, and **Area** with instant AJAX updates.
- **90-Day Medical Eligibility Filter:** Automatically verifies `last_donation_date` and lists only donors who have completed the mandatory 90-day recovery interval.
- **Live Emergency Feed:** Displays active blood requests tagged by urgency (**Critical**, **Urgent**, **Normal**) alongside required units, hospital details, and target dates.

### Role-Based Workspaces (RBAC)
- **Donor Workspace:** Toggle real-time availability, volunteer for open blood requests, and maintain a personal donation log that automatically recalculates next eligible donation dates.
- **Seeker / Hospital Workspace:** Post emergency blood requests (`1–20` units), track volunteer donor responses, and mark requests as **Fulfilled** once resolved.
- **Admin Control Panel:** Monitor network-wide statistics, manage user accounts (activate/disable), and oversee blood requests across districts.

### Security & Custom MVC Engine
- **Custom Core Framework:** Hand-crafted `Router`, `Controller`, `Model`, `Validator`, and `Auth` classes with clean URL rewriting via `.htaccess`.
- **Hardened Authentication:** Uses `password_hash()`, `session_version` invalidation, and brute-force login throttling (`failed_logins` & `locked_until` cooldowns).
- **Query & Output Safety:** Enforces PDO prepared statements (`ATTR_EMULATE_PREPARES => false`), strict input validation, XSS output escaping, and `.htaccess` blocking of internal directories (`config/`, `core/`, `models/`, `views/`).

---

## Project Architecture

```text
hemolink/
├── config/
│   ├── Database.php          # Singleton PDO connection & first-run admin activation
│   └── local.example.php     # Environment configuration template
├── controllers/
│   ├── AdminController.php   # Network moderation & user management
│   ├── AuthController.php    # Registration, login, logout & session control
│   ├── DonorController.php   # Donor profile, availability & donation logs
│   ├── PublicController.php  # Landing page, live stats & AJAX filtering
│   └── SeekerController.php  # Blood request creation & fulfillment
├── core/
│   ├── Auth.php              # Role guards & session security helpers
│   ├── Controller.php        # Base controller & JSON/view response handlers
│   ├── Model.php             # Base database model wrapper
│   ├── Router.php            # Front-controller HTTP method & path dispatcher
│   └── Validator.php         # Server-side payload & field validation
├── models/
│   ├── BloodRequest.php      # Emergency request & volunteer response queries
│   ├── Donor.php             # 90-day eligibility & district/area search logic
│   └── User.php              # Account persistence & login lockout tracking
├── public/
│   ├── css/style.css         # Responsive UI styling
│   ├── images/               # Brand mark & vector assets
│   ├── js/
│   │   ├── app.js            # Application bootstrap & event delegation
│   │   ├── cards.mjs         # Dynamic donor & request card renderers
│   │   ├── forms.mjs         # AJAX form submission & validation UI
│   │   └── workspace.mjs     # Authenticated role dashboard interactions
│   └── icons.svg             # Inline SVG icon sprite sheet
├── views/
│   ├── partials/             # Reusable server-rendered donor & request cards
│   ├── home.html             # Semantic application shell & modals
│   └── home.php              # Server-side hydration & JSON state injection
├── .htaccess                 # Clean URL routing & sensitive file protection
├── database.sql              # Normalized MySQL schema & Bangladesh district seed
└── index.php                 # Application entry point
```

---

## Database Schema

The relational schema (`database.sql`) uses `InnoDB` with `utf8mb4` encoding across 6 core tables:

| Table | Purpose |
| :--- | :--- |
| `districts` | Stores Bangladesh districts and JSON arrays of covered local areas. |
| `users` | Manages credentials, roles (`admin`, `donor`, `seeker`), phone numbers, and login lockouts. |
| `donors` | Links donor accounts to blood group, location, availability toggle, and last donation date. |
| `blood_requests` | Tracks hospital name, required units, urgency tier, deadline, and `Open`/`Fulfilled` status. |
| `request_responses` | Records unique donor volunteer commitments per blood request. |
| `donations` | Logs completed donation dates and hospitals for eligibility verification. |

---

## Local Installation & Setup

1. **Clone the repository**
   ```bash
   git clone [https://github.com/Shihabusa/hemolink-blood-donation.git](https://github.com/Shihabusa/hemolink-blood-donation.git)
   cd hemolink-blood-donation
   ```

2. **Import the database**
   - Create a MySQL/MariaDB database named `hemolink`.
   - Import `database.sql` via phpMyAdmin or the MySQL CLI:
     ```bash
     mysql -u root -p hemolink < database.sql
     ```

3. **Configure environment credentials**
   - Copy `config/local.example.php` to `config/local.php` and update your database credentials and initial admin password (`14–72` characters):
     ```php
     <?php
     declare(strict_types=1);

     return [
         'DB_HOST' => '127.0.0.1',
         'DB_PORT' => '3306',
         'DB_NAME' => 'hemolink',
         'DB_USER' => 'root',
         'DB_PASS' => 'your_database_password',
         'COOKIE_SECURE' => 'false',
         'ADMIN_EMAIL' => 'admin@hemolink.local',
         'ADMIN_PASSWORD' => 'StrongAdminPass#2026',
         'DB_SSL_CA' => '',
     ];
     ```

4. **Run locally**
   - Serve via Apache (with `mod_rewrite` enabled) or PHP's built-in server:
     ```bash
     php -S localhost:8000
     ```
   - Open `http://localhost:8000` in your browser. The administrator account activates automatically on the first database connection.

---

## Author

**Abdur Rahaman Shihab**  
GitHub: [@Shihabusa](https://github.com/Shihabusa)