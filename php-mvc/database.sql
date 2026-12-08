-- HemoLink | MySQL 8 / MariaDB 10.2+. Import into an empty UTF-8 database.
SET NAMES utf8mb4;
SET time_zone = '+06:00';
CREATE TABLE districts (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL UNIQUE, areas JSON NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE users (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(180) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL, role ENUM('admin','donor','seeker') NOT NULL, phone VARCHAR(24) NOT NULL DEFAULT '',
 disabled TINYINT(1) NOT NULL DEFAULT 0, session_version INT UNSIGNED NOT NULL DEFAULT 0, failed_logins INT NOT NULL DEFAULT 0, locked_until DATETIME NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE donors (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL UNIQUE, blood_group ENUM('A+','A-','B+','B-','O+','O-','AB+','AB-') NOT NULL,
 district_id INT UNSIGNED NOT NULL, area VARCHAR(100) NOT NULL, is_available TINYINT(1) NOT NULL DEFAULT 1, last_donation_date DATE NULL,
 CONSTRAINT fk_donor_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, CONSTRAINT fk_donor_district FOREIGN KEY(district_id) REFERENCES districts(id),
 INDEX idx_finder(blood_group,district_id,is_available,last_donation_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE blood_requests (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, seeker_id INT UNSIGNED NOT NULL, blood_group ENUM('A+','A-','B+','B-','O+','O-','AB+','AB-') NOT NULL,
 hospital VARCHAR(160) NOT NULL, district_id INT UNSIGNED NOT NULL, area VARCHAR(100) NOT NULL, units TINYINT UNSIGNED NOT NULL,
 urgency ENUM('Critical','Urgent','Normal') NOT NULL, status ENUM('Open','Fulfilled') NOT NULL DEFAULT 'Open', notes TEXT NOT NULL,
 needed_by DATE NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_request_seeker FOREIGN KEY(seeker_id) REFERENCES users(id), CONSTRAINT fk_request_district FOREIGN KEY(district_id) REFERENCES districts(id),
 CHECK(units BETWEEN 1 AND 20), INDEX idx_open_requests(status,needed_by,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE request_responses (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, request_id INT UNSIGNED NOT NULL, donor_id INT UNSIGNED NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY unique_volunteer(request_id,donor_id), FOREIGN KEY(request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
 FOREIGN KEY(donor_id) REFERENCES donors(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE donations (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, donor_id INT UNSIGNED NOT NULL, donation_date DATE NOT NULL, hospital VARCHAR(160) NOT NULL,
 FOREIGN KEY(donor_id) REFERENCES donors(id) ON DELETE CASCADE, INDEX idx_history(donor_id,donation_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
START TRANSACTION;
INSERT INTO districts(name,areas) VALUES
('Dhaka','["Dhanmondi","Mirpur","Uttara","Gulshan","Mohammadpur","Shahbagh"]'),('Chattogram','["Panchlaish","Agrabad","Halishahar","Khulshi"]'),
('Sylhet','["Zindabazar","Ambarkhana","Upashahar"]'),('Rajshahi','["Boalia","Motihar","Rajpara"]'),('Khulna','["Sonadanga","Khalishpur","Daulatpur"]'),
('Barishal','["Sadar","Nathullabad","Rupatali"]'),('Rangpur','["Sadar","Dhap","College Road"]'),('Mymensingh','["Sadar","Charpara","Maskanda"]'),
('Cumilla','["Kandirpar","Tomchom Bridge","Kotbari"]'),('Gazipur','["Tongi","Joydebpur","Konabari"]'),('Narayanganj','["Fatullah","Siddhirganj","Bandar"]'),('Bogura','["Sadar","Satmatha","Sherpur"]');
-- Deliberately inactive until ADMIN_PASSWORD is supplied. No shared default password.
INSERT INTO users(name,email,password_hash,role) VALUES ('Network Administrator','admin@hemolink.local','!activate-on-install','admin');
-- Sample records: non-authenticating accounts, no real contact details. Omit this block in live deployments.
INSERT INTO users(name,email,password_hash,role) VALUES
('Community Hospital Desk','hospital@example.invalid','!demo','seeker'),('Tanvir Ahmed','tanvir@example.invalid','!demo','donor'),
('Nusrat Jahan','nusrat@example.invalid','!demo','donor'),('Rafi Hasan','rafi@example.invalid','!demo','donor'),('Sadia Islam','sadia@example.invalid','!demo','donor');
INSERT INTO donors(user_id,blood_group,district_id,area,last_donation_date) VALUES(3,'O+',1,'Dhanmondi',DATE_SUB(CURDATE(),INTERVAL 120 DAY)),(4,'B+',1,'Mirpur',NULL),(5,'A+',2,'Panchlaish',NULL),(6,'AB+',3,'Zindabazar',NULL);
INSERT INTO donations(donor_id,donation_date,hospital) VALUES(1,DATE_SUB(CURDATE(),INTERVAL 120 DAY),'Dhaka Medical College Hospital');
INSERT INTO blood_requests(seeker_id,blood_group,hospital,district_id,area,units,urgency,notes,needed_by,created_at) VALUES
(2,'B+','Dhaka Medical College Hospital',1,'Shahbagh',2,'Critical','Please coordinate with the hospital before travelling.',DATE_ADD(CURDATE(),INTERVAL 1 DAY),DATE_SUB(NOW(),INTERVAL 12 MINUTE)),
(2,'O-','Square Hospital',1,'Dhanmondi',1,'Urgent','An eligible matching donor is needed.',DATE_ADD(CURDATE(),INTERVAL 1 DAY),DATE_SUB(NOW(),INTERVAL 38 MINUTE));
COMMIT;
