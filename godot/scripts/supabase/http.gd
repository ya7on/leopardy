class_name Http
extends Node
## Sends independent HTTP requests and returns the raw response bytes.


## HTTP error responses retain their status and body. Transport failures have status zero.
func request(
	url: String, method: HTTPClient.Method, headers: PackedStringArray, body: String = ""
) -> Dictionary:
	var http := HTTPRequest.new()
	http.timeout = 15.0
	http.max_redirects = 0
	add_child(http)
	if http.request(url, headers, method, body) != OK:
		http.queue_free()
		return {"status": 0, "data": null, "error": "REQUEST_FAILED"}

	var response: Array = await http.request_completed
	http.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS:
		return {"status": 0, "data": null, "error": "NETWORK_ERROR"}
	return {"status": response[1], "data": response[3], "error": null}
