def round_scores(student_scores):
    n = len(student_scores)
    i = 0
    while i < n:
        student_scores[i] = round(student_scores[i])
        i = i +1
    return student_scores 
    
def count_failed_students(student_scores):
    i,fail = 0,0
    n = len(student_scores)
    for i in range(n):
        if student_scores[i] <= 40:
            fail = fail +1
        else:
            continue
    return fail

def above_threshold(student_scores, threshold):
    grade = []
    for i in range(len(student_scores)):
        if student_scores[i] >= threshold:
            grade.append(student_scores[i])

    return grade

def letter_grades(highest):
    diff = highest - 40
    interval = round(diff / 4)

    D = 41
    C = D + interval
    B = C + interval
    A = B + interval

    return [D, C, B, A]

def student_ranking(student_scores, student_names):
    rank = []
    n = len(student_names)
    for i in range(0,n):
        rank.append(f"{i+1}. {student_names[i]}: {student_scores[i]}")
    return rank

def perfect_score(student_info):
    n = len(student_info)
    for i in range(0,n):
        if student_info[i][1]==100:
            return student_info[i]
    return []