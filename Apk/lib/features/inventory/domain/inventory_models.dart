class LocationItem {
  final String locationCode;
  final String locationName;
  final String department;

  const LocationItem({
    required this.locationCode,
    required this.locationName,
    required this.department,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LocationItem &&
          runtimeType == other.runtimeType &&
          locationCode == other.locationCode &&
          locationName == other.locationName &&
          department == other.department;

  @override
  int get hashCode => Object.hash(locationCode, locationName, department);

  factory LocationItem.fromJson(Map<String, dynamic> json) {
    return LocationItem(
      locationCode: (json['LocationCode'] ?? json['locationCode'] ?? json['Location'] ?? '').toString(),
      locationName: (json['LocationName'] ?? json['locationName'] ?? json['Name'] ?? json['name'] ?? '').toString(),
      department: (json['Department'] ?? json['department'] ?? 'General').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'location_code': locationCode,
        'location_name': locationName,
        'department': department,
      };

  String get displayName {
    if (locationName.isNotEmpty && locationCode.isNotEmpty && locationName != locationCode) {
      return '$locationName ($locationCode)';
    }
    return locationName.isNotEmpty ? locationName : locationCode;
  }
}

class MappedFile {
  final String armyNumber;
  final String fileTitle;
  final String subject;
  final String department;
  final String rack;
  final String shelf;
  final String status;
  final String tagId;
  final String locationCode;
  bool isScanned;
  DateTime? scannedAt;

  MappedFile({
    required this.armyNumber,
    required this.fileTitle,
    required this.subject,
    required this.department,
    required this.rack,
    required this.shelf,
    required this.status,
    required this.tagId,
    required this.locationCode,
    this.isScanned = false,
    this.scannedAt,
  });

  factory MappedFile.fromJson(Map<String, dynamic> json) {
    return MappedFile(
      armyNumber: (json['ArmyNumber'] ?? json['armyNumber'] ?? '').toString(),
      fileTitle: (json['SRName'] ?? json['srName'] ?? json['FileTitle'] ?? json['fileTitle'] ?? json['Subject'] ?? '').toString(),
      subject: (json['Subject'] ?? json['subject'] ?? '').toString(),
      department: (json['Department'] ?? json['department'] ?? '').toString(),
      rack: (json['Rack'] ?? json['rack'] ?? '').toString(),
      shelf: (json['Shelf'] ?? json['shelf'] ?? '').toString(),
      status: (json['Status'] ?? json['status'] ?? 'Active').toString(),
      tagId: (json['EPC'] ?? json['epc'] ?? json['RfidTagId'] ?? json['tagId'] ?? '').toString(),
      locationCode: (json['Location'] ?? json['location'] ?? json['LocationCode'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'ArmyNumber': armyNumber,
        'SRName': fileTitle,
        'Subject': subject,
        'Department': department,
        'Rack': rack,
        'Shelf': shelf,
        'Status': status,
        'EPC': tagId,
        'Location': locationCode,
      };
}

class MislocatedFile {
  final int? id;
  final String armyNumber;
  final String fileTitle;
  final String tagId;
  final String actualLocationCode;
  final String actualLocationName;
  final Map<String, dynamic> rawJson;
  bool isSelected;

  MislocatedFile({
    this.id,
    required this.armyNumber,
    required this.fileTitle,
    required this.tagId,
    required this.actualLocationCode,
    required this.actualLocationName,
    required this.rawJson,
    this.isSelected = false,
  });

  factory MislocatedFile.fromJson(Map<String, dynamic> json, String currentLocCode) {
    return MislocatedFile(
      id: json['Id'] ?? json['id'],
      armyNumber: (json['ArmyNumber'] ?? json['armyNumber'] ?? '').toString(),
      fileTitle: (json['SRName'] ?? json['srName'] ?? json['FileTitle'] ?? '').toString(),
      tagId: (json['EPC'] ?? json['epc'] ?? json['RfidTagId'] ?? '').toString(),
      actualLocationCode: (json['Location'] ?? json['location'] ?? json['LocationCode'] ?? '').toString(),
      actualLocationName: (json['LocationName'] ?? json['locationName'] ?? json['Location'] ?? '').toString(),
      rawJson: json,
    );
  }
}

class ActivityLog {
  final int? id;
  final String activityType;
  final String armyNumber;
  final String epc;
  final String srName;
  final String location;
  final String status;
  final String timestamp;

  ActivityLog({
    this.id,
    required this.activityType,
    required this.armyNumber,
    required this.epc,
    required this.srName,
    required this.location,
    required this.status,
    required this.timestamp,
  });

  factory ActivityLog.fromMap(Map<String, dynamic> map) {
    return ActivityLog(
      id: map['id'],
      activityType: (map['activity_type'] ?? '').toString(),
      armyNumber: (map['army_number'] ?? '').toString(),
      epc: (map['epc'] ?? '').toString(),
      srName: (map['sr_name'] ?? '').toString(),
      location: (map['location'] ?? '').toString(),
      status: (map['status'] ?? '').toString(),
      timestamp: (map['timestamp'] ?? '').toString(),
    );
  }
}
