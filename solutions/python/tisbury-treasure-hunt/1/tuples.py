"""Functions to help Azara and Rui locate pirate treasure."""


def get_coordinate(record):
    return record[1]

def convert_coordinate(coordinate):
   return (coordinate[0],coordinate[1])

def compare_records(azara_record, rui_record):
    azara_coord = convert_coordinate(azara_record[1])
    rui_coord = rui_record[1]
    return azara_coord == rui_coord


def create_record(azara_record, rui_record):
    azara_coord = convert_coordinate(azara_record[1])
    if azara_coord == rui_record[1]:
        return azara_record+rui_record
    else:
        return 'not a match'

def clean_up(combined_record_group):
    report = ""
    for record in combined_record_group:
        cleaned_record = record[:1] + record[2:]
        report += f"{cleaned_record}\n"
    return report