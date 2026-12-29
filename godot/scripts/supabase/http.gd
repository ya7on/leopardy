class_name Http
extends Node
## The client uses one HTTPRequest node for each request. It returns the raw response bytes.

const DEFAULT_TIMEOUT_SECONDS := 15.0


## HTTP errors keep the status and body. A transport error gives a status of zero.
func request(
	url: String,
	method: HTTPClient.Method,
	headers: PackedStringArray,
	body: String = "",
	timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS
) -> Dictionary:
	var http := HTTPRequest.new()
	http.timeout = timeout_seconds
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
