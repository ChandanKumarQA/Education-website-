class Course {
  final String id, title; final String? description; final int pricePaise;
  Course({required this.id, required this.title, this.description, required this.pricePaise});
  factory Course.fromJson(Map<String, dynamic> j) =>
      Course(id: j['id'], title: j['title'], description: j['description'], pricePaise: j['pricePaise']);
}
